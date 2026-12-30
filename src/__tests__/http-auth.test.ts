import { createHmac } from 'node:crypto';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { startHttpServer } from '../http.js';

const secret = 'test-only-signing-key-for-http-requests';
let server: Server | undefined;

async function listen() {
  server = await startHttpServer();
  const { address, port } = server.address() as AddressInfo;
  expect(address).toBe('127.0.0.1');
  return `http://127.0.0.1:${port}`;
}

function ping(base: string, key?: string) {
  const message = `t=${Math.floor(Date.now() / 1000)}`;
  const headers = new Headers({
    'Content-Type': 'application/json',
    Accept: 'application/json, text/event-stream',
  });
  if (key) {
    const signature = createHmac('sha256', key).update(message).digest('hex');
    headers.set('X-Gateway-S2S', `${message},v1=${signature}`);
  }
  return fetch(base + '/mcp', {
    method: 'POST',
    headers,
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'ping' }),
  });
}

describe('HTTP authentication', () => {
  beforeEach(() => {
    vi.stubEnv('MCP_HTTP_PORT', '0');
    vi.stubEnv('MCP_HTTP_HOST', '127.0.0.1');
    vi.stubEnv('AUTH_MODE', undefined);
    vi.stubEnv('CONDUIT_S2S_SECRET', secret);
    vi.stubEnv('MCP_ALLOW_INSECURE_DEV', undefined);
  });

  afterEach(async () => {
    vi.unstubAllEnvs();
    if (server) {
      const current = server;
      server = undefined;
      await new Promise<void>((resolve) => current.close(() => resolve()));
    }
  });

  it.each([undefined, '', '   '])('rejects an empty secret (%j)', async (value) => {
    vi.stubEnv('CONDUIT_S2S_SECRET', value);
    await expect(listen()).rejects.toThrow(/CONDUIT_S2S_SECRET is empty/);
  });

  it.each([undefined, '1'])('rejects placeholders with dev flag %j', async (flag) => {
    vi.stubEnv('MCP_ALLOW_INSECURE_DEV', flag);
    vi.stubEnv('CONDUIT_S2S_SECRET', '  ChangeMe  ');
    await expect(listen()).rejects.toThrow(/CONDUIT_S2S_SECRET is a known placeholder/);
  });

  it.each([undefined, '1'])('rejects a 31-character secret after trimming with dev flag %j', async (flag) => {
    vi.stubEnv('MCP_ALLOW_INSECURE_DEV', flag);
    vi.stubEnv('CONDUIT_S2S_SECRET', `  ${'x'.repeat(31)}  `);
    await expect(listen()).rejects.toThrow(/^CONDUIT_S2S_SECRET must be at least 32 characters after trimming\.$/);
  });

  it('starts and verifies signatures with a 32-character secret', async () => {
    const key = 'x'.repeat(32);
    vi.stubEnv('CONDUIT_S2S_SECRET', key);
    expect((await ping(await listen(), key)).status).toBe(200);
  });

  it('rejects unknown AUTH_MODE values', async () => {
    vi.stubEnv('AUTH_MODE', 'gatway');
    await expect(listen()).rejects.toThrow(/Invalid AUTH_MODE/);
  });

  it('forces local development without a secret onto loopback', async () => {
    vi.stubEnv('MCP_HTTP_HOST', '0.0.0.0');
    vi.stubEnv('CONDUIT_S2S_SECRET', '');
    vi.stubEnv('MCP_ALLOW_INSECURE_DEV', '1');
    expect((await ping(await listen())).status).toBe(200);
  });

  it.each([undefined, '', 'env', 'gateway'])('checks signatures with AUTH_MODE=%j', async (mode) => {
    vi.stubEnv('AUTH_MODE', mode);
    vi.stubEnv('MCP_ALLOW_INSECURE_DEV', '1');
    const base = await listen();
    const health = await fetch(base + '/health');
    expect(health.status).toBe(200);
    expect(await health.json()).toMatchObject({ mode: mode === 'gateway' ? 'gateway' : 'standalone' });
    expect((await fetch(base + '/mcp')).status).toBe(401);
    expect((await ping(base)).status).toBe(401);
    expect((await ping(base, 'wrong-test-only-signing-key-for-http')).status).toBe(401);
    const response = await ping(base, secret);
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ id: 1, result: {} });
  });
});
