#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
command -v node >/dev/null || { echo "Node.js >=22 requerido"; exit 1; }
node -e 'if (+process.versions.node.split(".")[0]<22) process.exit(1)' || { echo "Node.js >=22 requerido"; exit 1; }
command -v npm >/dev/null
export PLAYWRIGHT_BROWSERS_PATH="${XDG_CACHE_HOME:-$HOME/.cache}/ecoagent/browsers"
npm install --ignore-scripts --no-audit --no-fund
npm exec -- playwright install chromium
npm test
echo "Instalacion local preparada. Para iniciar: bash scripts/start-linux.sh"
