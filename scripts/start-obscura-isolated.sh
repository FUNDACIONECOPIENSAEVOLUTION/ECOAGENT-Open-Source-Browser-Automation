#!/usr/bin/env bash
# Experimental foreground launcher; does not modify existing services.
set -euo pipefail
umask 077
exe="${OBSCURA_EXECUTABLE:-obscura}"
command -v "$exe" >/dev/null || { echo 'Obscura executable missing' >&2; exit 1; }
command -v ss >/dev/null || { echo 'ss required' >&2; exit 1; }
if [[ -n "$(ss -H -ltn 'sport = :8795')" ]]; then
  echo 'Port 8795 occupied; refusing to reuse session' >&2
  exit 1
fi
base="${XDG_STATE_HOME:-$HOME/.local/state}/ecobrowser"
mkdir -p -- "$base"
state="$(mktemp -d "$base/isolated.XXXXXXXX")"
unset OBSCURA_ALLOW_PRIVATE_NETWORK
printf 'Dedicated storage: %s\n' "$state"
printf 'Loopback endpoint: http://127.0.0.1:8795/mcp\n'
printf 'Network isolation has not been verified.\n'
exec "$exe" --storage-dir "$state" mcp --http --host 127.0.0.1 --port 8795
