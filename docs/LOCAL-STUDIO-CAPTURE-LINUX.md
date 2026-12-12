# Local applications and public navigation: separate scopes
ECOAGENT remains a general-purpose browser. Existing public HTTPS navigation, reviewed domain requests and request_view for new public origins remain unchanged; new origins require local approval, and access is subject to site capabilities and restrictions. Local network, filesystem, browser profiles and arbitrary ports must not be enabled in that public policy.

Linux EcoBlend: the existing viewer at http://127.0.0.1:8788 is the only local capture target of this tool. 8787 is the receiver, 8789 materials, 8790 ECOAGENT, 8791 bridge, 8080/8081 coordination. These other services are not made browsable by this change. Windows remains unchanged; adapt separately after platform testing.

## Authorize a bounded visual mission
From the installed ECOAGENT Linux repository:
```bash
"$HOME/.local/ecoagent-node/bin/node" connector/ecoblend-capture-linux.mjs grant job-studio-uy64pzow
```
Explicit local approval allows up to three capture attempts of that exact project within 20 minutes; each successful capture may be shared through the existing ecoagent_ecoblend_review tool until the same expiry. Use the actual project ID. No arbitrary code, edits, URLs, model files, or directory input. New project IDs need new approval. The local EcoBlend viewer must already be open. Capture failures consume an attempt. No background execution.

- ecoagent_ecoblend_capture action=status: permit state.
- action=capture, job=authorized ID: invoke existing installed Linux visual capture script with fixed project, record revision and hash images; return metadata.
- ecoagent_ecoblend_review view=iso or another listed view: return the approved PNG via MCP.
- Local CLI status or revoke (without ID) checks/removes permission and shared review. Revoke is serialized with capture; if an operation is active it reports failure, not success. Wait for current operation to finish or stop the connector, then revoke. An interrupted lock fails closed; only the local operator may remove a stale .ecoagent-capture-lock after confirming no capture is running.

No credentials or photos published to GitHub. A live MCP transport with refreshed tool discovery is still required. Local tests and tool registration do not resolve HTTP 429 or verify remote access. Geometry corrections remain in existing authorized Direct Engine; no generic local execution. 
