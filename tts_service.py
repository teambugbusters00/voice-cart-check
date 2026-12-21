"""Restricted optional Kokoro voice endpoint; no user audio or text is sent upstream."""
import datetime
import os
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

MODEL = "hexgrad/Kokoro-82M"
PROMPTS = {
    "verify": "कृपया सही बजट बोलकर या बटन दबाकर पुष्टि करें।",
    "clarify": "मैंने दो अलग रकम सुनीं। कृपया अपना सही बजट चुनें।",
    "confirm": "बजट, साइज़ और रंग एक बार जाँच लें। फिर अपनी पसंद का विकल्प चुनें।",
}
ORIGIN = "https://voice-cart-check.onrender.com"


class Speech:
    def __init__(self, token=None, *, make_client=None, now=None):
        self.token = token
        self.make_client = make_client
        self.now = now or (lambda: datetime.datetime.now(datetime.timezone.utc).date())
        self.cache = {}
        self.lock = threading.Lock()
        self.day = None
        self.calls = 0

    def audio(self, name):
        if name not in PROMPTS:
            return 404, "", b""
        if not self.token:
            return 503, "", b""
        with self.lock:
            if name in self.cache:
                return self.cache[name]
            day = self.now()
            if day != self.day:
                self.day, self.calls = day, 0
            if self.calls >= 6:
                return 429, "", b""
            self.calls += 1
            try:
                factory = self.make_client
                if factory is None:
                    from huggingface_hub import InferenceClient
                    factory = InferenceClient
                client = factory(provider="deepinfra", api_key=self.token, timeout=8)
                audio = client.text_to_speech(
                    PROMPTS[name], model=MODEL,
                    extra_body={"voice": "hf_alpha", "response_format": "mp3"},
                )
                if not isinstance(audio, bytes) or not 3 <= len(audio) <= 1_000_000:
                    return 502, "", b""
                if audio.startswith(b"RIFF") and audio[8:12] == b"WAVE":
                    content_type = "audio/wav"
                elif audio.startswith(b"ID3") or (audio[0] == 255 and audio[1] & 224 == 224):
                    content_type = "audio/mpeg"
                else:
                    return 502, "", b""
                result = (200, content_type, audio)
                self.cache[name] = result
                return result
            except Exception:
                # Avoid emitting provider errors: they may include request metadata.
                return 502, "", b""


def serve(speech):
    class Handler(BaseHTTPRequestHandler):
        def do_GET(self):
            origin = self.headers.get("Origin")
            if self.path == "/healthz":
                self.respond(200, "text/plain", b"ok", origin)
                return
            if origin != ORIGIN:
                self.respond(403, "", b"", origin)
                return
            if not self.path.startswith("/api/speak/"):
                self.respond(404, "", b"", origin)
                return
            status, content_type, body = speech.audio(self.path.removeprefix("/api/speak/"))
            self.respond(status, content_type, body, origin)

        def respond(self, status, content_type, body, origin):
            self.send_response(status)
            self.send_header("Content-Length", str(len(body)))
            self.send_header("X-Content-Type-Options", "nosniff")
            self.send_header("Vary", "Origin")
            if origin == ORIGIN:
                self.send_header("Access-Control-Allow-Origin", ORIGIN)
            if content_type:
                self.send_header("Content-Type", content_type)
            self.send_header("Cache-Control", "public, max-age=86400" if content_type.startswith("audio/") else "no-store")
            self.end_headers()
            self.wfile.write(body)

    ThreadingHTTPServer(("0.0.0.0", int(os.environ.get("PORT", "8000"))), Handler).serve_forever()


if __name__ == "__main__":
    serve(Speech(os.environ.get("HF_TOKEN")))
