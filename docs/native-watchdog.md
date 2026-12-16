# Native tunnel watchdog

Opt-in Windows task for the existing `ecoagent` process-mode runtime, not the historical REST startup. Install only reviewed code into `D:\ECOAGENT\scripts\watch-native-tunnel.ps1`. Run `powershell -NoProfile -File D:\ECOAGENT\scripts\watch-native-tunnel.ps1 -Register` to register under the current interactive user. Checks at logon and every five minutes for one year; no elevated privileges. Run without switches for a single check; `-Remove` unregisters the task without stopping the tunnel. Optional `-EnableApprovalUI` applies on a new connection, not to an already running runtime; propagation must be tested locally.

Uses the existing alias and credential, never creates a tunnel, never stops a runtime, never prints credentials. Shares maintenance.lock with the installer; skips while maintenance is active. Writes only redacted status in local-config/native-watchdog-status.json. No automatic code updates or external submissions. No guarantee of reconnect when logged out, computer asleep, network unavailable or credential revoked. Windows execution, scheduling and recovery acceptance remain pending. Do not intentionally disconnect an active browser session to test recovery.

Acceptance: run once against ready runtime; confirm status ready and uninterrupted ChatGPT health. Register and inspect task, then verify a scheduled execution. Test recovery only during idle maintenance, retain existing runtime identity. Confirm the 35 exposed tools afterward.

## Recovery budget (Windows only)

The watchdog additionally requires the reviewed `scripts/native-watchdog-policy.mjs` beside the PowerShell script. It uses the existing bundled Node executable; no additional runtime or port is required. An unambiguous `status: disconnected`, `status: stopped` or equivalent standalone status permits at most two reserved reconnect attempts per outage, spaced at least five minutes apart. Ambiguous status never permits reconnect. A verified ready state clears the outage budget; it does not restart a process.

Authentication errors, quota, HTTP 429, HTTP 404 and terminated sessions suspend automatic reconnect until the runtime is verified ready again following operator review; there is no attempt to bypass a remote limit or recreate a session. The schedule still checks status, but does not reconnect while suspended. Corrupt recovery metadata or an old unsuccessful status is fail-closed. The budget is persisted before asking the official client to reconnect, so restarting the watchdog cannot reset it. No application job is retried.

The state file holds only fixed status labels, UTC timestamps, attempt count and blocked flag. Diagnostic output includes a redacted subset. Use the existing read-only Windows recovery command first; after manually restoring the authorized runtime, run a single status check and confirm the budget resets. Do not delete the state file to bypass a block.

Synthetic Node policy tests: `node --test test/native-watchdog-policy.test.mjs`. Windows PowerShell syntax and the official client status format must be validated on the Windows CI runner and then on the Dell during idle maintenance. The strict status parser intentionally pauses on unrecognized output instead of risking a duplicate runtime. The remote endpoint can only be verified by a successful tool call on the intended installation.
