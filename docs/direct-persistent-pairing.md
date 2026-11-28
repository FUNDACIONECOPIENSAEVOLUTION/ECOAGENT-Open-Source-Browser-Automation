# Chrome Direct: durable pairing acceptance specification

The current 0.5.2 session memory is deliberately temporary. Durable pairing must not reuse the Studio capability URL, runtime API key, browser login or temporary operator key.

## Proposed protocol
- Pair only following an explicit action in the local Studio and extension. Bind the registration to the exact extension origin and a locally generated device identity.
- Store only a verifier for a dedicated random device credential on the server; use current-user protected local storage on Windows for any secret at rest. Do not sync credentials or include them in Git, installer backups, logs or MCP responses.
- Issue short-lived scoped session authorization after device verification. Device registration has no calendar expiration and remains valid until explicitly revoked. Only short-lived session authorization expires and renews automatically. Revoked devices cannot renew. Rotation and revocation invalidate active sessions.
- Keep existing loopback host and extension-origin checks. Reject missing origins, invalid credentials, unknown device IDs and unsolicited pairing. No external listener.
- A persistent pairing does not grant activeTab, permit unattended inspection or authorize any mutation. Existing operator review and explicit sharing remain mandatory.
- Provide a Studio-side revoke control independent of the extension, plus a local forget control. Clearing the popup alone is not server revocation.
- If protected storage is unavailable or corrupt, fail closed and fall back to explicit temporary pairing, never to plaintext persistence.

## Acceptance gates
1. Pair once using Studio and the real Chrome extension.
2. Close and reopen the popup; then restart Chrome and the local engine separately. Reconnect only for the paired extension.
3. Verify rejection of an unrelated origin, wrong credential, expired authorization and replayed/revoked registration.
4. Revoke from Studio and verify that the former device cannot renew after a restart.
5. Confirm no secret appears in MCP, logs or diagnostic output, no new site permissions are granted, and every inspection still requires operator review and result sharing.
6. Verify Windows installation, protected storage, startup watchdog and actual MCP tool discovery independently.

Each future installation must generate independent device credentials and local configuration; never distribute an existing pairing. Public distribution is deferred until local acceptance.

Status: registry primitive implemented; protected storage, endpoint integration and real Windows acceptance pending. Do not describe 0.5.2 as permanent pairing.
