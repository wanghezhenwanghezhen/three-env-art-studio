"""Serve the editor and its two optional, read-only local palette feeds."""
import argparse
import hashlib
import http.client
import json
import socket
import webbrowser
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit


# Reviewed releases. Only these exact response bytes are sent to the editor.
WEB = Path(__file__).resolve().parent / 'web'
FEEDS = json.loads((WEB / 'src' / 'palette-sources.json').read_text(encoding='utf-8'))
MAX_FEED_BYTES = 2 * 1024 * 1024


class EditorServer(ThreadingHTTPServer):
    # Windows SO_REUSEADDR permits competing listeners on the same port.
    def server_bind(self):
        if hasattr(socket, 'SO_EXCLUSIVEADDRUSE'):
            self.allow_reuse_address = False
            self.socket.setsockopt(socket.SOL_SOCKET, socket.SO_EXCLUSIVEADDRUSE, 1)
        super().server_bind()


class EditorHandler(SimpleHTTPRequestHandler):
    def do_GET(self):
        if not self.palette_request():
            super().do_GET()

    def do_HEAD(self):
        if not self.palette_request():
            super().do_HEAD()

    def reply_json(self, status, payload, version=None, digest=None):
        body = payload if isinstance(payload, bytes) else json.dumps(payload).encode()
        self.send_response(status)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Content-Length', str(len(body)))
        self.send_header('Cache-Control', 'no-store')
        self.send_header('X-Content-Type-Options', 'nosniff')
        if version:
            self.send_header('X-Palette-Version', version)
        if digest:
            self.send_header('X-Palette-SHA256', digest)
        self.end_headers()
        if self.command != 'HEAD':
            self.wfile.write(body)

    def palette_request(self):
        route = urlsplit(self.path)
        if not route.path.startswith('/api/'):
            return False
        source = route.path.removeprefix('/api/palettes/')
        if source not in FEEDS or route.query:
            self.reply_json(404, {'status': 'unknown-feed'})
            return True
        feed = FEEDS[source]
        path, version, expected = feed['path'], feed['version'], feed['sha256']
        # The path and loopback destination are fixed. No redirects or proxies.
        upstream = http.client.HTTPConnection('127.0.0.1', 8322, timeout=3)
        try:
            upstream.request('GET', path, headers={'Accept': 'application/json'})
            response = upstream.getresponse()
            if response.status != 200:
                status, body = 502, {'status': 'upstream-error', 'httpStatus': response.status}
            elif response.headers.get_content_type() != 'application/json':
                status, body = 502, {'status': 'invalid-feed'}
            else:
                body = response.read(MAX_FEED_BYTES + 1)
                actual = hashlib.sha256(body).hexdigest()
                if len(body) > MAX_FEED_BYTES:
                    status, body = 502, {'status': 'oversize-feed'}
                elif actual != expected:
                    status, body = 409, {'status': 'changed', 'observedSha256': actual}
                else:
                    status = 200
        except (OSError, http.client.HTTPException):
            status, body = 503, {'status': 'offline'}
        finally:
            upstream.close()
        self.reply_json(status, body, version, expected)
        return True

def port_listening(port):
    with socket.socket() as sock:
        sock.settimeout(1)
        return sock.connect_ex(('127.0.0.1', port)) == 0


def is_editor(port):
    """Identify the UI and the fixed palette endpoint, including an offline feed."""
    connection = http.client.HTTPConnection('127.0.0.1', port, timeout=5)
    try:
        connection.request('GET', '/')
        response = connection.getresponse()
        if response.status != 200 or response.headers.get_content_type() != 'text/html':
            return False
        page = response.read(65536)
        if '<title>街景风格台'.encode() not in page or b'<canvas id="view"' not in page:
            return False
        connection.close()
        connection.request('HEAD', '/api/palettes/trend')
        api = connection.getresponse()
        return (api.status in (200, 409, 502, 503)
                and api.getheader('X-Palette-Version') == FEEDS['trend']['version']
                and api.getheader('X-Palette-SHA256') == FEEDS['trend']['sha256'])
    except (OSError, http.client.HTTPException):
        return False
    finally:
        connection.close()


def open_preview(port):
    url = f'http://127.0.0.1:{port}/'
    try:
        opened = webbrowser.open(url)
    except (OSError, webbrowser.Error):
        opened = False
    if not opened:
        print(f'请在浏览器中打开 {url}', flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--port', type=int, default=18965)
    parser.add_argument('--open', action='store_true', help='启动或复用本机风格台并打开浏览器')
    args = parser.parse_args()
    if not 0 <= args.port <= 65535:
        parser.error('端口应在 0 到 65535 之间')

    def open_existing():
        if not is_editor(args.port):
            parser.exit(1, f'端口 {args.port} 已被其他服务占用。请使用 --port 选择空闲端口。\n')
        print(f'正在打开已运行的街景风格台 http://127.0.0.1:{args.port}/', flush=True)
        open_preview(args.port)

    if args.open and args.port and port_listening(args.port):
        open_existing()
        return
    try:
        server = EditorServer(('127.0.0.1', args.port), partial(EditorHandler, directory=str(WEB)))
    except OSError:
        if args.open and args.port and port_listening(args.port):
            open_existing()
            return
        raise
    with server:
        print(f'http://127.0.0.1:{server.server_port}/', flush=True)
        if args.open:
            open_preview(server.server_port)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == '__main__':
    main()
