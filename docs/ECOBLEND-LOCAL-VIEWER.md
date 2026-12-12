# EcoBlend local viewer QA — pilot
Separate opt-in local test, not a new remote MCP tool. Run on the computer hosting EcoBlend 0.9.16 (Linux or Windows), where Node and the existing ECOAGENT connector dependencies and Chrome are available. The Linux EcoBlend launcher starts 8787 (panel), 8788 (viewer), 8789 (materials); this test uses only 8788. No public IP, port forwarding, API key, or changes to public web policy.

From the ECOAGENT repository root:
```sh
node --test connector/ecoblend-view-policy.test.mjs
node connector/ecoblend-view-smoke.mjs --confirm-local-review
```
The script opens an isolated local browser, blocks external requests, POSTs, WebSockets and management routes, stops automatic model following, checks the current project and revision, captures four camera views locally and writes a report under local-config/ecoblend-review. No capture is uploaded. Captures alone do not certify CAD accuracy or visual content. This is version-specific to the actual 0.9.16 viewer, not a guarantee for other versions.

Next acceptance: test on Linux with actual model, confirm WebGL/canvas and four PNGs visually; adapt to the existing locally authorized MCP runtime using fixed actions and explicit local scope. Keep CAD modifications in EcoBlend Direct Engine authorized jobs. Do not configure arbitrary loopback or LAN access. No remote tool registration in this pilot. Separate local runtime on Linux required if ECOAGENT remains on Windows. No credential sharing in GitHub.
