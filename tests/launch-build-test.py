#!/usr/bin/env python3
# Tests for the launch branch of skills/scene-flow/scripts/build.py. One fixture project is built with
# tests/theme-fixture.sh; each case copies it, breaks one input in cues.json, and runs build.py.
import glob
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
FIXTURE = None
FIXTURE_RUN = None
FIXTURE16 = None
FIXTURE16_RUN = None
TMP = None
# the sample shots, in order: intro spark panel photos cutout compress resize send recap dot home front


def setUpModule():
    global FIXTURE, FIXTURE_RUN, FIXTURE16, FIXTURE16_RUN, TMP
    TMP = tempfile.mkdtemp(prefix="launch-build-test-")
    FIXTURE_RUN = subprocess.run(["bash", os.path.join(ROOT, "tests", "theme-fixture.sh"), TMP, "--theme", "launch"],
                                 capture_output=True, text=True)
    FIXTURE = os.path.join(TMP, "demo")
    FIXTURE16_RUN = subprocess.run(["bash", os.path.join(ROOT, "tests", "theme-fixture.sh"), os.path.join(TMP, "16x9"),
                                    "--theme", "launch", "--format", "16x9"], capture_output=True, text=True)
    FIXTURE16 = os.path.join(TMP, "16x9", "demo")


def tearDownModule():
    shutil.rmtree(TMP, ignore_errors=True)


class LaunchBuild(unittest.TestCase):
    fixture, fixture_run, label = property(lambda self: FIXTURE), property(lambda self: FIXTURE_RUN), "launch"

    def project(self):
        self.assertEqual(self.fixture_run.returncode, 0,
                         "theme-fixture.sh --theme %s failed: %s" % (self.label, self.fixture_run.stderr[-400:]))
        d = tempfile.mkdtemp(dir=TMP)
        shutil.rmtree(d)
        shutil.copytree(self.fixture, d, ignore=shutil.ignore_patterns("snapshots"))
        return d

    def run_in(self, d, script):
        return subprocess.run([sys.executable, os.path.join("scripts", script)], cwd=d, capture_output=True, text=True,
                              env={**os.environ, "PYTHONIOENCODING": "utf-8"})

    def edit_cues(self, d, change):
        p = os.path.join(d, "cues.json")
        data = json.load(open(p, encoding="utf-8"))
        change(data)
        json.dump(data, open(p, "w", encoding="utf-8"), ensure_ascii=False)

    def rejects(self, d, detail):
        r = self.run_in(d, "build.py")
        self.assertNotEqual(r.returncode, 0, r.stdout)
        self.assertIn("cues.json", r.stderr)
        self.assertIn(detail, r.stderr)

    def test_valid_build_writes_shots_the_end_pull_and_swooshes(self):
        d = self.project()
        r = self.run_in(d, "build.py")
        self.assertEqual(r.returncode, 0, r.stderr)
        ledger = json.load(open(os.path.join(d, "ledger.json"), encoding="utf-8"))
        # one canvas clip and the end card: the camera moves are shots; the end pull is the only seam
        self.assertEqual([(s["id"], s["technique"]) for s in ledger["seams"]], [("canvas->ec", "end pull")])
        self.assertNotIn("selector", ledger["seams"][0]["exit"])
        shots = ledger["shots"]
        self.assertEqual([s["id"] for s in shots], ["intro", "spark", "panel", "photos", "cutout", "compress", "resize",
                                                    "send", "recap", "dot", "home", "front"])
        self.assertEqual(shots[0]["in"], "open")
        frames = {"fade": 14, "rise": 28, "push": 27, "pull": 39, "whip": 29, "shrink": 18, "recap": 24, "cut": 0}
        for s in shots[1:]:
            self.assertEqual(s["dur"], round(frames[s["in"]] / 60.0, 4), s["id"])
        for a, b in zip(shots, shots[1:]):
            self.assertEqual(a["end"], b["t"])
        # a swoosh at the start of each rise, push, pull, and whip shot, and on no other seam
        swooshes = sorted(c["t"] for c in ledger["cues"] if c["sound"] == "swoosh")
        self.assertEqual(swooshes, sorted(s["t"] for s in shots if s["in"] in ("rise", "push", "pull", "whip")))
        self.assertEqual(len(swooshes), 4)
        self.assertTrue(all(c["sound"] in ("pop", "laser", "click", "swoosh") for c in ledger["cues"]))
        page = open(os.path.join(d, "index.html"), encoding="utf-8").read()
        self.assertIn('const SHOTS = [{"id":"intro","kind":"title","in":"open"', page)
        self.assertNotIn("@@", page)

    def test_end_card_lasts_the_measured_length(self):
        d = self.project()
        self.assertEqual(self.run_in(d, "build.py").returncode, 0)
        page = open(os.path.join(d, "index.html"), encoding="utf-8").read()
        ec = float(re.search(r"const EC = ([0-9.]+);", page).group(1))
        end = float(re.search(r"const END = ([0-9.]+);", page).group(1))
        self.assertAlmostEqual(end - ec, 5.50, places=2)

    def test_build_is_deterministic(self):
        d = self.project()
        self.assertEqual(self.run_in(d, "build.py").returncode, 0)
        first = open(os.path.join(d, "index.html"), encoding="utf-8").read()
        self.assertEqual(self.run_in(d, "build.py").returncode, 0)
        self.assertEqual(first, open(os.path.join(d, "index.html"), encoding="utf-8").read())

    def test_page_has_one_tail_pin_and_caption_container(self):
        d = self.project()
        self.assertEqual(self.run_in(d, "build.py").returncode, 0)
        self.assertEqual(self.run_in(d, "karaoke.py").returncode, 0)
        page = open(os.path.join(d, "index.html"), encoding="utf-8").read()
        self.assertEqual(page.count('id="kara"'), 1)
        self.assertEqual(page.count("tl.set({}, {}, "), 1)

    def test_kit_reads_the_frame_size_from_frame_js(self):
        d = self.project()
        for path in glob.glob(os.path.join(d, "assets", "launch", "kit", "*.js")):
            if os.path.basename(path) == "frame.js":
                continue
            code = "\n".join(l.split("//")[0] for l in open(path, encoding="utf-8"))
            self.assertNotRegex(code, r"\b(1080|1920)\b", path)

    def test_rejects_unknown_kind(self):
        d = self.project()
        self.edit_cues(d, lambda c: c["scenes"][3].update({"kind": "poster"}))
        self.rejects(d, "invalid kind")

    def test_rejects_unknown_move(self):
        d = self.project()
        self.edit_cues(d, lambda c: c["scenes"][3].update({"in": "slide"}))
        self.rejects(d, "invalid in")

    def test_rejects_shrink_after_a_title(self):
        d = self.project()
        self.edit_cues(d, lambda c: c["scenes"][3].update({"kind": "title"}))   # photos becomes a title; cutout shrinks it
        self.rejects(d, "keeps the screen before it")

    def test_rejects_fifth_shrink(self):
        d = self.project()
        self.edit_cues(d, lambda c: c["scenes"][3].update({"in": "shrink"}))   # photos to send: five shrinks in a row
        self.rejects(d, "fifth shrink")

    def test_rejects_recap_without_its_seam(self):
        d = self.project()
        self.edit_cues(d, lambda c: c["scenes"][8].update({"in": "fade"}))
        self.rejects(d, "a recap opens with in recap")

    def test_rejects_shot_shorter_than_its_seam(self):
        d = self.project()

        def change(c):   # cutout one word after photos starts, inside photos' pull seam
            c["scenes"][4]["at"] = {"sentence": 5, "word": "ảnh"}
            del c["beats"]["photos-burst"]
            c["sfx"] = [row for row in c["sfx"] if row["beat"] != "photos-burst"]
        self.edit_cues(d, change)
        self.rejects(d, "shot too short")

    def test_rejects_band(self):
        d = self.project()
        self.edit_cues(d, lambda c: c["scenes"][2].update({"band": "top"}))
        self.rejects(d, "invalid band")


class Launch16x9Test(LaunchBuild):
    fixture, fixture_run, label = (property(lambda self: FIXTURE16), property(lambda self: FIXTURE16_RUN),
                                   "launch --format 16x9")

    def test_page_is_1920x1080_with_plain_subtitles(self):
        d = self.project()
        page = open(os.path.join(d, "index.html"), encoding="utf-8").read()
        self.assertIn('data-width="1920" data-height="1080"', page)
        self.assertIn(open(os.path.join(d, "parts", "layout.css"), encoding="utf-8").read().strip(), page)
        self.assertIn('class="kin"', page)
        self.assertNotIn('class="kw"', page)
        self.assertNotIn("@@", page)


if __name__ == "__main__":
    unittest.main()
