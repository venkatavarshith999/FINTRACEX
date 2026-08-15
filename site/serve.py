#!/usr/bin/env python3
"""
Zero-dependency local server for the FinTraceX static site.
Usage:  python3 serve.py [port]      (default port 8080)
Then open http://localhost:8080 in your browser.

Why not just double-click index.html?
Browsers block ES module imports (used to load React/D3/Recharts/Lucide
from CDN) under the file:// protocol. Serving over http:// (even just
localhost) avoids that restriction.
"""
import http.server
import socketserver
import sys

PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8080

class Handler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, ".jsx": "text/babel", ".js": "application/javascript"}

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("X-Frame-Options", "SAMEORIGIN")
        self.send_header("X-XSS-Protection", "1; mode=block")
        self.send_header("Referrer-Policy", "strict-origin-when-cross-origin")
        super().end_headers()

if __name__ == "__main__":
    with socketserver.TCPServer(("", PORT), Handler) as httpd:
        print(f"FinTraceX running at http://localhost:{PORT}  (Ctrl+C to stop)")
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            print("\nStopped.")
