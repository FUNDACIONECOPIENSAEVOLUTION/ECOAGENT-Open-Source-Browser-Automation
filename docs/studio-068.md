# Studio 0.68.0 — user-directed open-web navigation

Adds local HTTPS address entry to Studio. The user opens a new tab in the browser displaying Studio, with noopener/noreferrer; no server fetch or arbitrary remote browser routing. In habitual Chrome, authorize the tab with Chrome Direct. Existing isolated MCP engine still uses its approved origin policy; cross-origin automatic navigation, DNS-safe arbitrary remote fetching and remote Direct tool exposure remain pending. This is not universal autonomous navigation. No changes to submission or credential permissions.
