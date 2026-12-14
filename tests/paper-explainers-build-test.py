#!/usr/bin/env python3
# Tests for the Paper Explainers kit on the cues branch of skills/scene-flow/scripts/build.py. Two fixture projects,
# 9:16 and 16:9, are built with tests/template-fixture.sh; each case copies one and checks or breaks it.
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import unittest

sys.dont_write_bytecode = True

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TEMPLATE = "paper-explainers/research-papers"
KIT = os.path.join(ROOT, "skills", "style-sampling", "templates", "paper-explainers", "series", "research-papers", "kit")
RUNS = {}
TMP = None


def setUpModule():
    global TMP
    TMP = tempfile.mkdtemp(prefix="paper-build-test-")
    for fmt in ("9x16", "16x9"):
        out = os.path.join(TMP, fmt)
        RUNS[fmt] = (subprocess.run(["bash", os.path.join(ROOT, "tests", "template-fixture.sh"), out, "--template", TEMPLATE,
                                     "--format", fmt], capture_output=True, text=True), os.path.join(out, "demo"))


def tearDownModule():
    shutil.rmtree(TMP, ignore_errors=True)


class PaperBuild(unittest.TestCase):
    def project(self, fmt="9x16"):
        run, fixture = RUNS[fmt]
        self.assertEqual(run.returncode, 0, "template-fixture.sh %s failed: %s" % (fmt, run.stderr[-400:]))
        d = tempfile.mkdtemp(dir=TMP)
        shutil.rmtree(d)
        shutil.copytree(fixture, d, ignore=shutil.ignore_patterns("snapshots"))
        return d

    def run_in(self, d, script):
        return subprocess.run([sys.executable, os.path.join("scripts", script)], cwd=d, capture_output=True, text=True,
                              env={**os.environ, "PYTHONIOENCODING": "utf-8"})

    def page(self, d):
        return open(os.path.join(d, "index.html"), encoding="utf-8").read()

    def test_every_seam_is_an_engine_cut(self):
        d = self.project()
        cues = json.load(open(os.path.join(d, "cues.json"), encoding="utf-8"))
        self.assertTrue(all(row["in"] == "cut" for row in cues["scenes"][1:]))
        ledger = json.load(open(os.path.join(d, "ledger.json"), encoding="utf-8"))
        self.assertEqual(len(ledger["seams"]), len(cues["scenes"]))
        self.assertTrue(all(s["type"] == "hard" and s["swoosh"] for s in ledger["seams"]))
        self.assertEqual(len(ledger["cues"]), len(cues["sfx"]))

    def test_kit_seams_cover_every_scene_change(self):
        d = self.project()
        page = self.page(d)
        ids = [row["id"] for row in json.load(open(os.path.join(d, "cues.json"), encoding="utf-8"))["scenes"]]
        seams = re.findall(r'\["([a-z0-9]+)", "([a-z0-9]+)", "([a-z]+)", ([0-9.]+)\]', page)
        self.assertEqual([(a, b) for a, b, _, _ in seams], list(zip(ids, ids[1:])))
        kinds = {k for _, _, k, _ in seams}
        self.assertEqual(kinds, {"dip", "wash", "whip", "zoom", "scatter", "cut"})

    def test_every_wrap_has_both_veils(self):
        d = self.project()
        page = self.page(d)
        for sid in re.findall(r'id="w-([a-z0-9]+)"', page):
            if sid == "ec":
                continue
            block = page[page.index('id="w-%s"' % sid):]
            block = block[:block.index('<div class="scene clip"') if '<div class="scene clip"' in block else len(block)]
            self.assertIn('<div class="veil"></div>', block, sid)
            self.assertIn('<div class="veil mul"></div>', block, sid)

    def test_build_is_deterministic_and_seek_safe(self):
        d = self.project()
        self.assertEqual(self.run_in(d, "build.py").returncode, 0)
        first = self.page(d)
        self.assertEqual(self.run_in(d, "build.py").returncode, 0)
        self.assertEqual(first, self.page(d))
        timeline = open(os.path.join(KIT, "parts", "timeline.js"), encoding="utf-8").read()
        for banned in ("Math.random", "Date", "performance", "setTimeout", "setInterval", "requestAnimationFrame", "fetch("):
            self.assertNotIn(banned, timeline)

    def test_page_has_one_tail_pin_and_no_tokens(self):
        d = self.project()
        self.assertEqual(self.run_in(d, "karaoke.py").returncode, 0)
        page = self.page(d)
        self.assertEqual(page.count('id="kara"'), 1)
        self.assertEqual(len(re.findall(r"tl\.set\(\{\}, \{\}, [0-9.]+\);", page)), 1)
        self.assertNotIn("@@", page)

    def test_fonts_ship_with_the_project(self):
        d = self.project()
        faces = open(os.path.join(d, "parts", "fontfaces.txt"), encoding="utf-8").read()
        files = re.findall(r'url\("(assets/fonts/[^"]+)"\)', faces)
        self.assertEqual(len(files), 9)
        for f in files:
            self.assertTrue(os.path.isfile(os.path.join(d, f)), f)

    def test_page_is_1920x1080_with_plain_subtitles(self):
        d = self.project("16x9")
        self.assertEqual(self.run_in(d, "karaoke.py").returncode, 0)
        page = self.page(d)
        self.assertIn('data-width="1920" data-height="1080"', page)
        self.assertIn("html, body { width:1920px; height:1080px; }", page)
        self.assertNotIn('class="kw"', page)

    def add_media(self, d):
        """A photo scene 'photo' after today, on "today" in sentence 8, after every today beat."""
        f = os.path.join(d, "assets", "img", "photo.png")
        os.makedirs(os.path.dirname(f), exist_ok=True)
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-i", "testsrc2=s=640x480", "-frames:v", "1", f], check=True)
        digest = hashlib.sha256(open(f, "rb").read()).hexdigest()
        p = os.path.join(d, "cues.json")
        data = json.load(open(p, encoding="utf-8"))
        data["scenes"].append({"id": "photo", "in": "cut", "at": {"sentence": 8, "word": "today"},
                               "media": {"file": "assets/img/photo.png", "sha256": digest}})
        json.dump(data, open(p, "w", encoding="utf-8"))
        p = os.path.join(d, "parts", "scenes.part")
        text = open(p, encoding="utf-8").read().replace(
            '      <div class="scene clip" id="sc-ec"',
            '      <div class="scene" id="sc-photo">\n        <div class="wrap" id="w-photo">@@media:photo@@'
            '<div class="veil"></div><div class="veil mul"></div></div>\n      </div>\n\n'
            '      <div class="scene clip" id="sc-ec"', 1)
        open(p, "w", encoding="utf-8").write(text)

    def test_media_photo_card(self):
        for fmt in ("9x16", "16x9"):
            d = self.project(fmt)
            self.add_media(d)
            r = self.run_in(d, "build.py")
            self.assertEqual(r.returncode, 0, r.stderr)
            page = self.page(d)
            self.assertIn('<img id="m-photo" class="media" src="assets/img/photo.png" alt="">', page)
            self.assertRegex(page, r'var MEDIA = \[\["#m-photo",[0-9.]+\]\];')
            self.assertNotIn("@@", page)

    def test_rejects_media_without_slot(self):
        d = self.project()
        self.add_media(d)
        p = os.path.join(d, "parts", "scenes.part")
        open(p, "w", encoding="utf-8").write(open(p, encoding="utf-8").read().replace("@@media:photo@@", ""))
        r = self.run_in(d, "build.py")
        self.assertNotEqual(r.returncode, 0)
        self.assertIn("missing media slot", r.stderr)

    def test_rejects_band_in_16x9(self):
        d = self.project("16x9")
        p = os.path.join(d, "cues.json")
        data = json.load(open(p, encoding="utf-8"))
        data["scenes"][2]["band"] = "top"
        json.dump(data, open(p, "w", encoding="utf-8"))
        r = self.run_in(d, "build.py")
        self.assertNotEqual(r.returncode, 0)
        self.assertIn("remove band", r.stderr)


if __name__ == "__main__":
    unittest.main()
