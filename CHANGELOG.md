# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Security

- Node HTTP now rejects unknown `AUTH_MODE` values and requires a real `CONDUIT_S2S_SECRET` and signed `/mcp` requests. Only local development on `127.0.0.1` with `MCP_ALLOW_INSECURE_DEV=1` permits an empty secret.
- Pinned both Dockerfile stages to `node:26.15.1-alpine@sha256:5f34ae846dc28d3666d2929d94301a3cf79ca946c36f467525ee869dfb171e33`, replacing floating `node:26-alpine`, to fix CVE-2026-143945.
- Bump vite to 7.3.8 (via vitest ^3.2.4) to fix CVE-2026-140097 / GHSA-p4f5-76q4-ffq7 in the dev server (WYREAI-2194).

### Changed

- **Node.js 22 is now the minimum supported version, and the Docker image runs on Node.js 26.** `engines.node` moves from `>=20.0.0` to `>=22.0.0`, both Dockerfile stages move from `node:20-alpine` to `node:26-alpine`, and CI now tests on Node 22.x and 26.x instead of 20.x and 22.x. Node 20 is no longer supported.
- Release images are now signed with cosign keyless signing (Sigstore, GitHub OIDC), by digest. The release workflow pin moves to `WYRE-AI/reusable-workflows@4c8ca03`, and the caller grants `actions: read` where it was missing. See "Verifying the image" in the README.

### Fixed

- **The HTTP transport no longer exits on a malformed request (WYREAI-741).** The request
  target was parsed against the client-supplied `Host` header, and a value that does not parse
  (or a target such as `//`) threw inside the request listener before authentication. The
  target is now parsed against a fixed base, so `Host` is no longer consulted, and a target
  that still cannot be parsed gets a `400` JSON response while the server keeps running.

### Added
- Initial release: MCP server for ESET PROTECT's ESET Connect API.
- Device management tools: `esetprotect_list_device_groups`, `esetprotect_list_group_devices`, `esetprotect_list_devices`, `esetprotect_get_device`, `esetprotect_batch_get_devices`.
- Incident management tools: `esetprotect_list_detections`, `esetprotect_get_detection`, `esetprotect_list_detections_v2`, `esetprotect_get_detection_v2`, `esetprotect_batch_get_detections`, `esetprotect_list_detection_groups`, `esetprotect_get_detection_group`, `esetprotect_list_edr_rules`, `esetprotect_get_edr_rule`, `esetprotect_list_edr_rule_exclusions`, `esetprotect_get_edr_rule_exclusion`.
- Vulnerability management tools: `esetprotect_list_device_os_vulnerabilities`, `esetprotect_list_device_vulnerabilities`, `esetprotect_list_recent_scans`, `esetprotect_list_vulnerable_devices`.
- Patch management tools: `esetprotect_list_recent_application_patching_details`, `esetprotect_list_device_patches`, `esetprotect_list_patching_process_details`.
- User management tools: `esetprotect_list_users`, `esetprotect_get_user`, `esetprotect_batch_get_users`.
- Transparent OAuth2 password-grant token exchange and refresh (`POST /oauth/token`) wrapping every tool call, keyed by the full credential set to keep multi-tenant token caching isolated per customer.
- Regional endpoint support (`us`/`eu`/`de`/`jpn`/`ca`) via the `ESETPROTECT_REGION` credential field, applied to both the auth host and each of the five per-domain API hosts.
- Distinct error handling for invalid credentials (HTTP 401) versus rate limiting (HTTP 429).
