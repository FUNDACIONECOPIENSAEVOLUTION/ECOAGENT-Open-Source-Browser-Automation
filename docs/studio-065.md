# Studio 0.65.0 — browser engine selection

Set ECOAGENT_BROWSER_ENGINE=chrome in the local runtime environment to use installed Google Chrome through Playwright's supported channel. Default is portable Chromium. Both paths use isolated profiles and existing permissions; no access to personal Chrome tabs or stored passwords. Missing Chrome fails explicitly. Existing extension remains manually supervised; no remote bridge implemented by this change. General public browsing beyond the catalog and cross-origin navigation remain pending.
