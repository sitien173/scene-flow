#!/usr/bin/env python3
# Tests for skills/scene-flow/scripts/stock.py. The script runs in-process from a temp project directory
# against one fake server (http.server in a background thread) that stands in for all three provider APIs
# and their image CDNs. No network and no real keys.
import contextlib
import http.server
import importlib.util
import io
import json
import os
import shutil
import tempfile
import threading
import time
import unittest
import urllib.parse
from unittest import mock

from PIL import Image

import sys
sys.dont_write_bytecode = True

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SCRIPT = os.path.join(ROOT, "skills", "scene-flow", "scripts", "stock.py")
KEYS = {"pexels": "sentinel-pexels-111", "pixabay": "sentinel-pixabay-222", "unsplash": "sentinel-unsplash-333"}

_spec = importlib.util.spec_from_file_location("stock", SCRIPT)
stock = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(stock)


def png_bytes(size=(64, 96)):
    buffer = io.BytesIO()
    Image.new("RGB", size, (200, 30, 30)).save(buffer, "PNG")
    return buffer.getvalue()


class FakeProviders:
    """Serves /pexels, /pixabay and /unsplash API paths and /img/ files. Records (path, headers) per request."""

    def __init__(self):
        self.requests = []
        self.redirect = False
        fake = self

        class Handler(http.server.BaseHTTPRequestHandler):
            def log_message(self, *args):
                pass

            def _send(self, status, body, kind="application/json"):
                data = body if isinstance(body, bytes) else json.dumps(body).encode("utf-8")
                self.send_response(status)
                self.send_header("Content-Type", kind)
                self.send_header("Content-Length", str(len(data)))
                self.end_headers()
                self.wfile.write(data)

            def do_GET(self):
                url = urllib.parse.urlparse(self.path)
                query = urllib.parse.parse_qs(url.query)
                fake.requests.append((self.path, dict(self.headers)))
                auth = self.headers.get("Authorization")
                if fake.redirect and not url.path.startswith("/img/"):
                    self.send_response(302)
                    self.send_header("Location", fake.base + "/elsewhere")
                    self.send_header("Content-Length", "0")
                    return self.end_headers()
                if url.path.startswith("/img/"):
                    return self._send(200, png_bytes(), "image/png")
                if url.path == "/pexels/search":
                    if auth != KEYS["pexels"]:
                        return self._send(401, {"error": "bad key"})
                    return self._send(200, {"photos": [fake.pexels_photo(n) for n in range(3)]})
                if url.path == "/pixabay/":
                    if query.get("key") != [KEYS["pixabay"]]:
                        return self._send(400, "[ERROR 400] Invalid or missing API key (%s)." % query.get("key"), "text/plain")
                    return self._send(200, {"total": 2, "totalHits": 2, "hits": [fake.pixabay_hit(n) for n in range(2)]})
                if url.path == "/unsplash/search/photos":
                    if auth != "Client-ID " + KEYS["unsplash"]:
                        return self._send(401, {"errors": ["OAuth error"]})
                    return self._send(200, {"total": 1, "results": [fake.unsplash_photo()]})
                if url.path == "/unsplash/photos/Uns1Ab/download":
                    if auth != "Client-ID " + KEYS["unsplash"]:
                        return self._send(401, {"errors": ["OAuth error"]})
                    return self._send(200, {"url": fake.base + "/img/uns-full.png"})
                self._send(404, {"error": "not found"})

        self.server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Handler)
        self.base = "http://127.0.0.1:%d" % self.server.server_address[1]
        threading.Thread(target=self.server.serve_forever, daemon=True).start()

    def pexels_photo(self, n):
        return {"id": 100 + n, "width": 3000, "height": 4500, "url": "https://www.pexels.com/photo/x-%d/" % (100 + n),
                "photographer": "Pex Author", "photographer_url": "https://www.pexels.com/@pex",
                "src": {"original": self.base + "/img/pex-%d.png" % n, "medium": self.base + "/img/pex-%d-m.png" % n}}

    def pixabay_hit(self, n):
        return {"id": 200 + n, "pageURL": "https://pixabay.com/photos/x-%d/" % (200 + n), "imageWidth": 4000,
                "imageHeight": 2000, "user": "pixuser", "user_id": 48777,
                "webformatURL": self.base + "/img/pix-%d-w.png" % n, "largeImageURL": self.base + "/img/pix-%d.png" % n}

    def unsplash_photo(self):
        return {"id": "Uns1Ab", "width": 3000, "height": 4000,
                "urls": {"full": self.base + "/img/uns-full.png", "small": self.base + "/img/uns-small.png"},
                "links": {"html": "https://unsplash.com/photos/Uns1Ab",
                          "download_location": self.base + "/unsplash/photos/Uns1Ab/download"},
                "user": {"name": "Uns Author", "links": {"html": "https://unsplash.com/@uns"}}}

    def sent_to(self, prefix):
        return [r for r in self.requests if r[0].startswith(prefix)]

    def stop(self):
        self.server.shutdown()
        self.server.server_close()


class StockTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.fake = FakeProviders()

    @classmethod
    def tearDownClass(cls):
        cls.fake.stop()

    def setUp(self):
        self.fake.requests.clear()
        self.fake.redirect = False
        self.home = tempfile.mkdtemp(prefix="stock-home-")
        self.project = tempfile.mkdtemp(prefix="stock-project-")
        self.cwd = os.getcwd()
        os.chdir(self.project)
        self.env = os.path.join(self.home, ".env")
        self.write_env(KEYS)
        base = self.fake.base
        self.patches = [
            mock.patch.object(stock.settings, "PATH", stock.settings.Path(self.env)),
            mock.patch.dict(stock.API, {"pexels": base + "/pexels", "pixabay": base + "/pixabay", "unsplash": base + "/unsplash"}),
        ]
        for p in self.patches:
            p.start()

    def tearDown(self):
        for p in self.patches:
            p.stop()
        os.chdir(self.cwd)
        shutil.rmtree(self.home)
        shutil.rmtree(self.project)

    def write_env(self, keys):
        with open(self.env, "w", encoding="utf-8") as handle:
            for provider, key in keys.items():
                handle.write("%s=%s\n" % (stock.KEYS[provider], key))
        os.chmod(self.env, 0o600)

    def run_main(self, *argv):
        """(exit code or message, stdout, stderr). Exit code 0 when main returns."""
        out, err = io.StringIO(), io.StringIO()
        code = 0
        with contextlib.redirect_stdout(out), contextlib.redirect_stderr(err):
            try:
                stock.main(list(argv))
            except SystemExit as caught:
                code = caught.code
        return code, out.getvalue(), err.getvalue()

    def assert_no_keys(self, *texts):
        files = []
        for dirpath, _, names in os.walk(self.project):
            for name in names:
                with open(os.path.join(dirpath, name), "rb") as handle:
                    files.append(handle.read().decode("latin-1"))
        for key in KEYS.values():
            for text in list(texts) + files:
                self.assertNotIn(key, text)

    def test_default_search_uses_pexels_and_pixabay_only(self):
        code, out, err = self.run_main("search", "empty piggy bank")
        self.assertEqual(code, 0, err)
        self.assertTrue(self.fake.sent_to("/pexels/search"))
        self.assertTrue(self.fake.sent_to("/pixabay/"))
        self.assertEqual(self.fake.sent_to("/unsplash"), [])
        with open("research/stock/empty-piggy-bank/candidates.json", encoding="utf-8") as handle:
            data = json.load(handle)
        self.assertEqual([c["provider"] for c in data["candidates"]], ["pexels"] * 3 + ["pixabay"] * 2)
        self.assertEqual(data["orientation"], "portrait")
        with Image.open("research/stock/empty-piggy-bank/sheet.jpg") as sheet:
            self.assertEqual(sheet.size, (4 * stock.SHEET_CELL, 2 * stock.SHEET_CELL))
        self.assertIn("pexels:100", out)
        self.assert_no_keys(out, err)

    def test_key_placement_per_provider(self):
        self.run_main("search", "tree")
        self.run_main("search", "tree", "--provider", "unsplash")
        pex = self.fake.sent_to("/pexels/search")[0]
        self.assertEqual(pex[1].get("Authorization"), KEYS["pexels"])
        self.assertNotIn("key=", pex[0])
        pix = self.fake.sent_to("/pixabay/")[0]
        self.assertIn("key=" + KEYS["pixabay"], pix[0])
        self.assertNotIn("Authorization", pix[1])
        uns = self.fake.sent_to("/unsplash/search/photos")[0]
        self.assertEqual(uns[1].get("Authorization"), "Client-ID " + KEYS["unsplash"])
        self.assertEqual(uns[1].get("Accept-Version"), "v1")

    def test_image_downloads_carry_no_key(self):
        self.run_main("search", "tree")
        self.run_main("get", "pexels:100")
        images = self.fake.sent_to("/img/")
        self.assertTrue(images)
        for path, headers in images:
            self.assertNotIn("Authorization", headers)
            self.assertNotIn("key=", path)

    def test_orientation_from_meta_format(self):
        with open("meta.json", "w", encoding="utf-8") as handle:
            json.dump({"format": "16x9"}, handle)
        self.run_main("search", "tree")
        self.assertIn("orientation=landscape", self.fake.sent_to("/pexels/search")[0][0])
        self.assertIn("orientation=horizontal", self.fake.sent_to("/pixabay/")[0][0])

    def test_cache_reused_within_24_hours(self):
        self.run_main("search", "tree")
        count = len(self.fake.sent_to("/pexels/search"))
        self.run_main("search", "tree")
        self.assertEqual(len(self.fake.sent_to("/pexels/search")), count)
        later = time.time() + stock.CACHE_SECONDS + 1
        with mock.patch.object(stock.time, "time", return_value=later):
            self.run_main("search", "tree")
        self.assertEqual(len(self.fake.sent_to("/pexels/search")), count + 1)

    def test_missing_key_skips_provider(self):
        self.write_env({"pixabay": KEYS["pixabay"]})
        code, out, err = self.run_main("search", "tree")
        self.assertEqual(code, 0, err)
        self.assertIn("PEXELS_API_KEY is not set; skipped", err)
        self.assertEqual(self.fake.sent_to("/pexels"), [])

    def test_no_keys_exits_with_names(self):
        self.write_env({})
        code, _, _ = self.run_main("search", "tree")
        self.assertIn("PEXELS_API_KEY or PIXABAY_API_KEY", code)
        self.assertEqual(self.fake.requests, [])

    def test_unsplash_get_calls_download_location_once(self):
        self.run_main("search", "tree", "--provider", "unsplash")
        code, out, err = self.run_main("get", "unsplash:Uns1Ab")
        self.assertEqual(code, 0, err)
        self.assertEqual(len(self.fake.sent_to("/unsplash/photos/Uns1Ab/download")), 1)
        self.assertTrue(os.path.isfile("research/stock/unsplash-Uns1Ab.png"))
        with open(stock.SOURCES, encoding="utf-8") as handle:
            row = handle.read()
        self.assertIn("Unsplash License", row)
        self.assertIn("https://unsplash.com/@uns?utm_source=scene-flow&utm_medium=referral", row)
        self.assertIn("https://unsplash.com/?utm_source=scene-flow&utm_medium=referral", row)
        self.assert_no_keys(out, err)

    def test_unsplash_download_location_on_other_origin_refused(self):
        self.run_main("search", "tree", "--provider", "unsplash")
        path = "research/stock/tree/candidates.json"
        with open(path, encoding="utf-8") as handle:
            data = json.load(handle)
        data["candidates"][0]["download_location"] = "https://evil.example/download"
        with open(path, "w", encoding="utf-8") as handle:
            json.dump(data, handle)
        code, _, _ = self.run_main("get", "unsplash:Uns1Ab")
        self.assertIn("refused", code)
        self.assertEqual(self.fake.sent_to("/unsplash/photos"), [])

    def test_sources_row_and_no_duplicate(self):
        self.run_main("search", "tree")
        code, out, err = self.run_main("get", "pixabay:200", "--name", "tree-wide")
        self.assertEqual(code, 0, err)
        self.run_main("get", "pixabay:200", "--name", "tree-wide")
        with open(stock.SOURCES, encoding="utf-8") as handle:
            text = handle.read()
        self.assertTrue(text.startswith("# Sources\n"))
        rows = [line for line in text.splitlines() if line.startswith("- ")]
        self.assertEqual(len(rows), 1)
        self.assertIn("research/stock/tree-wide.png", rows[0])
        self.assertIn("Pixabay Content License", rows[0])
        self.assertIn("https://pixabay.com/users/pixuser-48777/", rows[0])
        self.assertIn("next: copy research/stock/tree-wide.png into assets/ and change its line in assets/SOURCES.md to the final assets/ path", out)

    def test_get_without_search_exits(self):
        code, _, _ = self.run_main("get", "pexels:999")
        self.assertIn("search first", code)

    def test_api_redirect_refused(self):
        self.fake.redirect = True
        code, _, _ = self.run_main("search", "tree", "--provider", "pexels")
        self.assertIn("refuses API redirects", code)
        self.assertEqual(len(self.fake.requests), 1)

    def test_pixabay_error_message_redacts_key(self):
        self.write_env({"pixabay": KEYS["pixabay"]})
        with mock.patch.object(stock, "api_get", side_effect=SystemExit("pixabay said " + KEYS["pixabay"])):
            code, out, err = self.run_main("search", "tree")
        self.assertNotIn(KEYS["pixabay"], code)
        self.assertIn("<redacted>", code)


class ConstantTests(unittest.TestCase):
    def test_public_api_endpoints(self):
        self.assertEqual(stock.API, {"pexels": "https://api.pexels.com/v1", "pixabay": "https://pixabay.com/api",
                                     "unsplash": "https://api.unsplash.com"})
        self.assertEqual(stock.DEFAULT_PROVIDERS, ("pexels", "pixabay"))
        self.assertEqual(stock.CACHE_SECONDS, 86400)


if __name__ == "__main__":
    unittest.main()
