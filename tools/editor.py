import argparse
import contextlib
import json
import mimetypes
import os
import select
import struct
import subprocess
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
ASSETS = {"/": "index.html", "/folio.css": "folio.css", "/app.js": "app.js",
          "/formulas.js":"formulas.js", "/find.js":"find.js", "/audit.js":"audit.js", "/scenario.js":"scenario.js", "/rules.js":"rules.js", "/charts.js":"charts.js", "/details.js":"details.js", "/grid.js": "grid.js", "/icons.js": "icons.js", "/client.js":"client.js"}
MAX_BODY = 33558528


class Engine:
    def __init__(self, path):
        self.lock = threading.Lock()
        self.process = subprocess.Popen(
            ["transfusion","run","--","worker",path],
            cwd=ROOT, stdin=subprocess.PIPE, stdout=subprocess.PIPE, bufsize=0)

    def close(self):
        self.process.stdin.close()
        try:
            self.process.wait(2)
        except subprocess.TimeoutExpired:
            self.process.kill()
            self.process.wait()
        self.process.stdout.close()

    def exchange(self, request):
        with self.lock:
            if self.process.poll() is not None:
                raise BrokenPipeError("workbook process exited")
            deadline = time.monotonic() + 40
            incoming = self.process.stdout.fileno()
            outgoing = self.process.stdin.fileno()

            def timeout():
                return max(deadline-time.monotonic(), 0)

            def read(n):
                if not select.select([incoming], [], [], timeout())[0]:
                    raise TimeoutError
                data = os.read(incoming, n)
                if not data:
                    raise BrokenPipeError
                return data

            try:
                pending = memoryview(struct.pack("<I", len(request)) + request)
                while pending:
                    if not select.select([], [outgoing], [], timeout())[1]:
                        raise TimeoutError
                    pending = pending[os.write(outgoing,pending[:4096]):]
                header = bytearray()
                while not header.endswith(b"\n"):
                    if len(header) > 30:
                        raise ValueError
                    header.extend(read(1))
                status,count = header.split()
                size = int(count)
                if status not in (b"ok",b"error") or not 0 <= size <= MAX_BODY:
                    raise ValueError
                result = bytearray()
                while len(result) < size:
                    result.extend(read(min(size-len(result),65536)))
                return status == b"ok", result
            except (OSError,ValueError):
                self.process.kill()
                raise


class Handler(BaseHTTPRequestHandler):
    def setup(self):
        super().setup()
        self.connection.settimeout(15)

    def log_message(self, fmt, *args):
        return

    def send(self, code, body=b"", content_type="text/plain; charset=utf-8"):
        self.send_response(code)
        self.send_header("Content-Type",content_type)
        self.send_header("Content-Length",str(len(body)))
        self.send_header("Cache-Control","no-store")
        self.send_header("X-Content-Type-Options","nosniff")
        self.send_header("Referrer-Policy","no-referrer")
        self.send_header("Content-Security-Policy",
                         "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; "
                         "object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'")
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if self.headers.get("Host") != self.server.authority:
            return self.send(403)
        if self.path == "/start.json":
            return self.send(200,self.server.initial,"application/json")
        if self.path not in ASSETS:
            return self.send(404)
        path = ROOT/"web"/ASSETS[self.path]
        self.send(200,path.read_bytes(),mimetypes.guess_type(path)[0] + "; charset=utf-8")

    def do_POST(self):
        if self.path != "/command":
            return self.send(404)
        if (self.headers.get("Host") != self.server.authority or
                self.headers.get("Origin") != "http://" + self.server.authority or
                self.headers.get("Content-Type") != "application/octet-stream"):
            return self.send(403)
        try:
            length = int(self.headers.get("Content-Length",""))
        except ValueError:
            return self.send(400)
        if length < 0 or length > MAX_BODY:
            return self.send(413,b"Request exceeds 32 MiB")
        data = self.rfile.read(length)
        if len(data) != length:
            return self.send(400)
        try:
            ok,result = self.server.engine.exchange(data)
        except (ValueError,OSError):
            return self.send(503,b"Workbook process stopped. Restart the editor.")
        self.send(200 if ok else 422,result,"application/octet-stream")


def main():
    parser = argparse.ArgumentParser(description="Run Folio in a local browser")
    parser.add_argument("workbook",nargs="?",type=Path,default=ROOT/"examples/harbor.folio")
    parser.add_argument("--port",type=int,default=0)
    args = parser.parse_args()
    with contextlib.closing(Engine(args.workbook.resolve())) as engine:
        ok, data = engine.exchange(b"view\n0\nA1\n")
        if not ok:
            raise SystemExit(data.decode())
        with ThreadingHTTPServer(("127.0.0.1",args.port),Handler) as server:
            server.engine = engine
            demo = args.workbook.resolve() == ROOT/"examples/harbor.folio"
            server.initial = json.dumps({
                "title":"Harbor editions" if demo else args.workbook.stem,
                "selection":"G2:G13" if demo else "A1",
            }).encode()
            server.authority = f"127.0.0.1:{server.server_port}"
            print(f"http://{server.authority}/",flush=True)
            print("One in-memory workbook. Download changes before closing the server.",flush=True)
            try:
                server.serve_forever()
            except KeyboardInterrupt:
                pass


if __name__ == "__main__":
    main()
