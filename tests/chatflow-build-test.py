#!/usr/bin/env python3
# Tests for the chatflow branch of skills/scene-flow/scripts/build.py. One fixture project is built with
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
# the sample shots, in order: intro connect flow chat check steps done board quiet close


def setUpModule():
    global FIXTURE, FIXTURE_RUN, FIXTURE16, FIXTURE16_RUN, TMP
    TMP = tempfile.mkdtemp(prefix="chatflow-build-test-")
    FIXTURE_RUN = subprocess.run(["bash", os.path.join(ROOT, "tests", "theme-fixture.sh"), TMP, "--theme", "chatflow"],
                                 capture_output=True, text=True)
    FIXTURE = os.path.join(TMP, "demo")
    FIXTURE16_RUN = subprocess.run(["bash", os.path.join(ROOT, "tests", "theme-fixture.sh"), os.path.join(TMP, "16x9"),
                                    "--theme", "chatflow", "--format", "16x9"], capture_output=True, text=True)
    FIXTURE16 = os.path.join(TMP, "16x9", "demo")


def tearDownModule():
    shutil.rmtree(TMP, ignore_errors=True)


class ChatflowBuild(unittest.TestCase):
    fixture, fixture_run, label = property(lambda self: FIXTURE), property(lambda self: FIXTURE_RUN), "chatflow"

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

    def test_valid_build_writes_shots_the_blur_cut_and_swooshes(self):
        d = self.project()
        r = self.run_in(d, "build.py")
        self.assertEqual(r.returncode, 0, r.stderr)
        ledger = json.load(open(os.path.join(d, "ledger.json"), encoding="utf-8"))
        # one canvas clip and the end card: the shot changes are drawn by the kit; the blur cut is the only seam
        self.assertEqual([(s["id"], s["technique"]) for s in ledger["seams"]], [("canvas->ec", "blur cut")])
        shots = ledger["shots"]
        self.assertEqual([s["id"] for s in shots], ["intro", "connect", "flow", "chat", "check", "steps", "done", "board",
                                                    "quiet", "close"])
        self.assertEqual(shots[0]["in"], "open")
        frames = {"rise": 10, "morph": 16, "zoom": 7, "push": 12, "pan": 22, "pull": 15, "whip": 18, "wipe": 14, "iris": 8}
        for s in shots[1:]:
            self.assertEqual(s["dur"], round(frames[s["in"]] / 30.0, 4), s["id"])
        for a, b in zip(shots, shots[1:]):
            self.assertEqual(a["end"], b["t"])
        # a swoosh at the start of each rise, morph, push, whip, and wipe shot, and on no other seam
        swooshes = sorted(c["t"] for c in ledger["cues"] if c["sound"] == "swoosh")
        self.assertEqual(swooshes, sorted(s["t"] for s in shots if s["in"] in ("rise", "morph", "push", "whip", "wipe")))
        self.assertEqual(len(swooshes), 5)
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
        self.assertAlmostEqual(end - ec, 2.67, places=2)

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
        for path in glob.glob(os.path.join(d, "assets", "chatflow", "kit", "*.js")):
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
        self.edit_cues(d, lambda c: c["scenes"][3].update({"in": "shrink"}))
        self.rejects(d, "invalid in")

    def test_rejects_wipe_into_a_light_shot(self):
        d = self.project()
        self.edit_cues(d, lambda c: c["scenes"][4].update({"in": "wipe"}))   # check is an app shot
        self.rejects(d, "opens a kinetic shot")

    def test_rejects_iris_not_out_of_a_kinetic_shot(self):
        d = self.project()
        self.edit_cues(d, lambda c: c["scenes"][5].update({"in": "iris"}))   # steps follows check, an app shot
        self.rejects(d, "opens a light shot out of a kinetic one")

    def test_rejects_zoom_after_a_title(self):
        d = self.project()
        self.edit_cues(d, lambda c: c["scenes"][2].update({"kind": "title"}))   # flow becomes a title; chat zooms out of it
        self.rejects(d, "grows an element of a diagram or app shot")

    def test_rejects_shot_shorter_than_its_seam(self):
        d = self.project()

        def change(c):   # done one word after steps starts, inside steps' pan seam
            c["scenes"][6]["at"] = {"sentence": 8, "word": "bước"}
            for beat in ("steps-list", "steps-scroll"):
                del c["beats"][beat]
            c["sfx"] = [row for row in c["sfx"] if row["beat"] != "steps-list"]
        self.edit_cues(d, change)
        self.rejects(d, "shot too short")

    def test_rejects_band(self):
        d = self.project()
        self.edit_cues(d, lambda c: c["scenes"][2].update({"band": "top"}))
        self.rejects(d, "invalid band")


class Chatflow16x9Test(ChatflowBuild):
    fixture, fixture_run, label = (property(lambda self: FIXTURE16), property(lambda self: FIXTURE16_RUN),
                                   "chatflow --format 16x9")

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
