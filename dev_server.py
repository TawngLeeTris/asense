"""Lightweight local dev server for ASENSE static/PWA files.
Maps /css/*, /script/*, /img/*, /models/* to the flat repo directory so all
existing production HTML paths resolve cleanly with zero 404 errors.
"""
from __future__ import annotations

import http.server
import json
import os
import socketserver
import urllib.error
import urllib.request
from urllib.parse import urlparse

ROOT = os.path.dirname(os.path.abspath(__file__))
PORT = int(os.environ.get("PORT", "8080"))


def load_env_file(filename: str) -> None:
    path = os.path.join(ROOT, filename)
    if not os.path.isfile(path):
        return
    with open(path, "r", encoding="utf-8") as f:
        for raw in f:
            line = raw.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            key, val = line.split("=", 1)
            key = key.strip()
            val = val.strip().strip('"').strip("'")
            if key and key not in os.environ:
                os.environ[key] = val


load_env_file(".env.local")
load_env_file(".env")

PREFIX_REWRITES = ("/css/", "/script/", "/img/", "/models/", "/html/")

DEMO_WELLS = [
    {"id": "demo-1", "type": "well", "name": "Giếng mẫu 1", "lat": 10.46, "lng": 105.635, "as_ppb": 4, "fe_mgl": 1.2, "method": "lab", "date": "2026-09-10", "note": "Dữ liệu minh họa"},
    {"id": "demo-2", "type": "well", "name": "Giếng mẫu 2", "lat": 10.80, "lng": 105.24, "as_ppb": 62, "fe_mgl": 0.4, "method": "lab", "date": "2026-09-12", "note": "Dữ liệu minh họa"},
    {"id": "demo-3", "type": "well", "name": "Giếng mẫu 3", "lat": 10.37, "lng": 105.43, "as_ppb": 23, "fe_mgl": 2.1, "method": "ai", "date": "2026-09-15", "note": "Dữ liệu minh họa"},
    {"id": "demo-4", "type": "well", "name": "Giếng mẫu 4", "lat": 10.25, "lng": 105.97, "as_ppb": 8, "fe_mgl": 0.9, "method": "kit", "date": "2026-09-18", "note": "Dữ liệu minh họa"},
    {"id": "demo-5", "type": "well", "name": "Giếng mẫu 5", "lat": 10.03, "lng": 105.78, "as_ppb": None, "fe_mgl": None, "method": "", "date": "", "note": "Dữ liệu minh họa: chưa đo"},
    {"id": "demo-6", "type": "station", "name": "Điểm nước sạch mẫu 1", "lat": 10.41, "lng": 105.56, "as_ppb": None, "fe_mgl": None, "method": "", "date": "", "note": "Dữ liệu minh họa"},
    {"id": "demo-7", "type": "station", "name": "Điểm nước sạch mẫu 2", "lat": 10.12, "lng": 105.88, "as_ppb": None, "fe_mgl": None, "method": "", "date": "", "note": "Dữ liệu minh họa"},
]


class AsenseHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT, **kwargs)

    def _send_json(self, payload, status=200):
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        parsed = urlparse(self.path)
        if parsed.path == "/api/config":
            return self._send_json({
                "supabaseUrl": os.environ.get("NEXT_PUBLIC_SUPABASE_URL", "").strip(),
                "supabaseAnonKey": os.environ.get("NEXT_PUBLIC_SUPABASE_ANON_KEY", "").strip(),
                "geminiConfigured": bool(os.environ.get("GEMINI_API_KEY", "").strip()),
            })
        if parsed.path == "/api/me":
            return self._send_json({"user": None})
        if parsed.path == "/wells":
            return self._send_json(DEMO_WELLS)
        if os.path.basename(parsed.path).startswith(".env") or parsed.path.startswith("/supabase/"):
            return self._send_json({"detail": "Forbidden"}, status=403)

        if parsed.path.startswith("/public/"):
            rel = parsed.path.lstrip("/")
            full = os.path.join(ROOT, *rel.split("/"))
            if os.path.isfile(full):
                return super().do_GET()

        for prefix in PREFIX_REWRITES:
            if parsed.path.startswith(prefix):
                candidate = parsed.path[len(prefix):]
                flat_path = os.path.join(ROOT, candidate)
                if os.path.isfile(flat_path):
                    self.path = "/" + candidate
                    break

        return super().do_GET()

    def do_POST(self):
        parsed = urlparse(self.path)
        if parsed.path in ("/api/aisense", "/support/chat", "/explain"):
            length = int(self.headers.get("Content-Length", "0"))
            raw = self.rfile.read(length) if length > 0 else b"{}"
            try:
                body = json.loads(raw.decode("utf-8"))
            except Exception:
                return self._send_json({"detail": "Invalid JSON"}, status=400)

            api_key = os.environ.get("GEMINI_API_KEY", "").strip()
            if not api_key:
                return self._send_json({
                    "detail": "Chưa cấu hình GEMINI_API_KEY trong .env.local.",
                    "answer": "AISENSE chưa được kết nối khóa Gemini API trên máy chủ. Hãy dán GEMINI_API_KEY vào file .env.local rồi khởi động lại server.",
                }, status=503)

            prompt = body.get("question") or (
                f"Giải thích ngắn gọn kết quả đo nước giếng: As={body.get('as_ppb')} µg/L, Fe={body.get('fe_mgl')} mg/L."
            )
            model = os.environ.get("GEMINI_MODEL", "gemini-2.5-flash")
            url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={api_key}"
            req_payload = json.dumps({
                "contents": [{"parts": [{"text": str(prompt)}]}],
                "systemInstruction": {
                    "parts": [{"text": "Bạn là AISENSE — trợ lý AI chuyên gia về nước ngầm, Asen và Sắt của dự án ASENSE (ĐH Bách khoa TP.HCM). Trả lời ngắn gọn, khoa học và thực tế."}]
                },
            }).encode("utf-8")
            req = urllib.request.Request(url, data=req_payload, headers={"Content-Type": "application/json"}, method="POST")
            try:
                with urllib.request.urlopen(req, timeout=20) as resp:
                    data = json.loads(resp.read().decode("utf-8"))
                answer = data["candidates"][0]["content"]["parts"][0]["text"].strip()
                return self._send_json({"answer": answer, "text": answer})
            except Exception as err:
                return self._send_json({"detail": str(err), "answer": "Không thể kết nối Gemini API lúc này."}, status=502)

        return self._send_json({"detail": "Not Found"}, status=404)

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()


class ReusableTCPServer(socketserver.TCPServer):
    allow_reuse_address = True


if __name__ == "__main__":
    with ReusableTCPServer(("127.0.0.1", PORT), AsenseHandler) as httpd:
        print(f"ASENSE dev server running at http://127.0.0.1:{PORT}")
        httpd.serve_forever()
