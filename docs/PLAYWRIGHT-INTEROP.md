# Microsoft Playwright MCP — interoperability
ECOAGENT already uses Microsoft's Playwright library in its production browser. This change reuses its existing handles and snapshot, not a second live browser for each mission.

## Production integration
- ecoagent_live_inspect: native select labels and disabled options, no raw values or selection state.
- ecoagent_locate: can return fresh already-permitted draft, toggle, attachment and dynamic-control references, not just links.
- Existing action validation, exact reference lifecycle, local authorizations and submission ledger remain authoritative.
- Chrome Direct remains distinct from the isolated Playwright browser. The latter is the proven Awesome Foundation route.

## Optional upstream compatibility benchmark
Use the official @playwright/mcp in a separate local environment only, with a synthetic loopback page. This avoids overwriting ECOAGENT's Playwright or MCP SDK dependencies. The benchmark must not be exposed as an arbitrary remote execution tool, import the usual Chrome profile, or replace the guarded submission and document interfaces. No API key or TinyFish subscription needed.

From the repository root, after the normal connector installation:
```powershell
npm install --prefix tools/playwright-mcp --no-save --package-lock=false @playwright/mcp@0.0.86
node connector/upstream-playwright-smoke.mjs
```
Use the portable Node/npm if not in PATH. Verify the version and audit the optional package before any deployment; if installation or audit fails, do not change the current connector. Chrome must be installed. This test opens only a synthetic local page, checks official tool registration and performs sample form typing and selection. It does not perform a grant application.
Chrome DevTools MCP is a later local diagnostic option, not required for the production path; do not enable a public debugging port.
Official projects: https://github.com/microsoft/playwright-mcp and https://github.com/ChromeDevTools/chrome-devtools-mcp.
