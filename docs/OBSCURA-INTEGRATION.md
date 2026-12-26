# ECOBrowser integration

Windows validation reported by operator on 2026-12-26:
- Node 22.23.5, Obscura 0.2.9, loopback port 8795.
- Six unit tests passed, zero failures.
- Discovery returned 38 tools.
- scripts/check-obscura-navigation.mjs returned navigationVerified:true for https://example.org/.
- Tested revision 9f9fd864ff6bd9c7e34b8f5c9996b2d8d64f5e53.

This is local Node-to-Obscura validation, not ChatGPT-to-Obscura validation.

## Remaining acceptance gates
1. Identify actual installed MCP entrypoint and OS profile.
2. Add an explicitly enabled public-read operation with dedicated unauthenticated browser state. Restrict destinations and redirects at network level, deny private addresses and credential access, and bound output/time.
3. Keep existing Chrome/Chromium/Firefox paths unchanged. No automatic replay of write actions.
4. Test the new operation locally, including denied destinations and sensitive tool rejection.
5. Refresh the existing authorized connector and invoke the operation from ChatGPT Instant. Verify engine identity and returned public page.
6. Repeat independently on Linux. No exposure of port 8795 to the public internet.

No cookie or storage-state export, arbitrary JavaScript, or credential tools should be exposed. Codex is not required by the local smoke test.
