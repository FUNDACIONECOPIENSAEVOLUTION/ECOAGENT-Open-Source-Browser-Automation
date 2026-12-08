#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
if [ -x "$HOME/.local/ecoagent-node/bin/node" ]; then
  export PATH="$HOME/.local/ecoagent-node/bin:$PATH"
fi
command -v node >/dev/null || { echo "Node.js >=22 requerido"; exit 1; }
node -e 'if (+process.versions.node.split(".")[0]<22) process.exit(1)' || { echo "Node.js >=22 requerido"; exit 1; }
command -v npm >/dev/null
export PLAYWRIGHT_BROWSERS_PATH="${XDG_CACHE_HOME:-$HOME/.cache}/ecoagent/browsers"
for dir in . cloud connector; do
  echo "=== Dependencias: $dir ==="
  (cd "$dir"; if [ -f package-lock.json ]; then npm ci --ignore-scripts --no-audit --no-fund; else npm install --ignore-scripts --no-audit --no-fund; fi)
done
npm exec -- playwright install chromium
(cd cloud && npm exec -- playwright install chromium)
(cd connector && node --input-type=module -e 'await import("@modelcontextprotocol/sdk/server/mcp.js"); await import("zod"); console.log("Connector imports OK")')
npm test
(cd cloud && npm test)
(cd connector && npm test)
echo "Instalacion local preparada. Para iniciar: bash scripts/start-linux.sh"
