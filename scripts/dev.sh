#!/usr/bin/env bash
# Serve the app's screens on this machine. Open the printed address in Chrome.
set -euo pipefail
cd "$(dirname "$0")/../app/src/main/assets/www"
PORT="${1:-8080}"
echo "Open http://localhost:$PORT   (Ctrl+C to stop; F12 then Ctrl+Shift+M for phone size)"
exec python3 -m http.server "$PORT" --bind 127.0.0.1
