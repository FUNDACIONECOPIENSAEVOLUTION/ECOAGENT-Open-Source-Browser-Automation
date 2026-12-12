#!/usr/bin/env bash
# Dedicated Linux stdio profile; does not start/stop existing HTTP services.
set -euo pipefail
if [[ "$(uname -s)" != Linux ]]; then
  echo "ECOAGENT Linux: sistema no compatible" >&2
  exit 1
fi
if [[ $# -ne 0 ]]; then
  echo "ECOAGENT Linux: no admite argumentos externos" >&2
  exit 1
fi
ROOT="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd -P)"
NODE="$HOME/.local/ecoagent-node/bin/node"
if [[ ! -x "$NODE" ]]; then
  NODE="$(command -v node || true)"
fi
if [[ -z "$NODE" || ! -x "$NODE" ]]; then
  echo "ECOAGENT Linux: falta Node >=22" >&2
  exit 1
fi
"$NODE" -e 'if (+process.versions.node.split(".")[0]<22) process.exit(1)' || {
  echo "ECOAGENT Linux: requiere Node >=22" >&2
  exit 1
}
export PLAYWRIGHT_BROWSERS_PATH="${XDG_CACHE_HOME:-$HOME/.cache}/ecoagent/browsers"
export ECOAGENT_BROWSER_ENGINE=chromium
# Enable the existing local approval interface; no approvals are granted here.
export ECOAGENT_ENABLE_APPROVAL_UI=1
export ECOAGENT_VISIBLE_BROWSER=1
# Control-plane credentials belong to the tunnel runtime, not the browser child.
unset CONTROL_PLANE_API_KEY OPENAI_API_KEY OPENAI_ADMIN_KEY
cd "$ROOT"
exec "$NODE" "$ROOT/connector/desktop.mjs"
