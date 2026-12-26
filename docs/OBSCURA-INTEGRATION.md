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

## Additional validation (2026-12-26)
- Windows operator verified scheduled watchdog recovery: PID 9284 replaced by 13660, loopback TCP 8795 available, task result 0.
- Local desktop MCP returned 67 tools, including discovery; Obscura reported 38 tools.
- Cross-platform mocked adapter tests and desktop syntax check passed in GitHub Actions run 52010288595 (Windows and Ubuntu, Node 22).
- The fixed-origin probe is separately gated by ECOAGENT_ENABLE_OBSCURA=1 and ECOAGENT_ENABLE_OBSCURA_PROBE=1. Keep the second flag disabled until a dedicated unauthenticated instance and network restrictions are verified.
- The probe's fixed destination and bounded response are not a network sandbox. Do not enable arbitrary URLs, redirects, cookies, storage, or evaluation through this adapter.
- Windows and Linux runtime deployment remain independent. Linux CI does not establish real Obscura availability.
- ChatGPT Instant tool catalog and end-to-end invocation remain unverified. Do not report discovery as navigation readiness.

## Latest operator evidence
Windows isolated watchdog, 10/10 unit tests, explicit private-IP blocking via fetch and MCP, fixed public probe successful, 68 local tools and tunnel ready. Remote catalog still missing new tools. See [installation guide](OBSCURA-INSTALL-ES.md).
