#!/usr/bin/env bash
# Serve the app's screens on this machine. Open the printed address in Chrome.
set -euo pipefail
cd "$(dirname "$0")/../app/src/main/assets/www"
PORT="${1:-8080}"
echo "Open http://localhost:$PORT   (Ctrl+C to stop; F12 then Ctrl+Shift+M for phone size)"
# Tells the browser to keep no copies: a mix of old and new files leaves the page blank.
exec python3 - "$PORT" <<'PY'
import sys
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

class Handler(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()

try:
    ThreadingHTTPServer(('127.0.0.1', int(sys.argv[1])), Handler).serve_forever()
except KeyboardInterrupt:
    pass
PY
