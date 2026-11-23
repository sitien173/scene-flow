#!/usr/bin/env python3
# Tests for the stickman-line-art theme in skills/scene-flow: the shared cue flow in build.py and add-sfx.py, plus the
# stickman-line-art files (handwritten text, fonts, deterministic timeline). One fixture project is built with
# tests/theme-fixture.sh; each case copies it, breaks one input in cues.json or look.json, and runs build.py.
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
TMP = None
# Vietnamese letters that the bundled Caveat subset has no glyph for (checked with fontTools on
# skills/scene-flow/assets/fonts/Caveat-latin-vietnamese.woff2). Handwritten scene text must avoid them.
CAVEAT_MISSING = set("ƠơƯưẠạẢảẤấẦầẨẩẪẫẬậẮắẰằẲẳẴẵẶặẺẻẾếỀềỂểỄễỆệỈỉỎỏỐốỒồỔổỖỗỘộỚớỜờỞởỠỡỢợỦủỨứỪừỬửỮữỰựỴỵỶỷ")


def setUpModule():
    global FIXTURE, FIXTURE_RUN, TMP
    TMP = tempfile.mkdtemp(prefix="stickman-line-art-build-test-")
    FIXTURE_RUN = subprocess.run(["bash", os.path.join(ROOT, "tests", "theme-fixture.sh"), TMP, "--theme", "stickman-line-art"],
                                 capture_output=True, text=True)
    FIXTURE = os.path.join(TMP, "demo")


def tearDownModule():
    shutil.rmtree(TMP, ignore_errors=True)


class StickmanBuild(unittest.TestCase):
    def project(self):
        self.assertEqual(FIXTURE_RUN.returncode, 0, "theme-fixture.sh --theme stickman-line-art failed: " + FIXTURE_RUN.stderr[-400:])
        d = tempfile.mkdtemp(dir=TMP)
        shutil.rmtree(d)
        shutil.copytree(FIXTURE, d, ignore=shutil.ignore_patterns("snapshots"))
        return d

    def run_in(self, d, script):
        return subprocess.run([sys.executable, os.path.join("scripts", script)], cwd=d, capture_output=True, text=True,
                              env={**os.environ, "PYTHONIOENCODING": "utf-8"})

    def edit_look(self, d, change):
        p = os.path.join(d, "look.json")
        with open(p, encoding="utf-8") as f:
            look = json.load(f)
        change(look)
        with open(p, "w", encoding="utf-8") as f:
            json.dump(look, f, ensure_ascii=False)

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

    def test_valid_build_writes_seams_and_cues(self):
        d = self.project()
        r = self.run_in(d, "build.py")
        self.assertEqual(r.returncode, 0, r.stderr)
        ledger = json.load(open(os.path.join(d, "ledger.json"), encoding="utf-8"))
        seams = {s["id"]: s for s in ledger["seams"]}
        self.assertEqual(len(seams), 8)
        # swoosh only on hard cuts (cut); never on slides or fades
        self.assertTrue(seams["split->first"]["swoosh"])
        self.assertTrue(seams["rest->second"]["swoosh"])
        self.assertTrue(seams["three->ask"]["swoosh"])
        self.assertTrue(seams["ask->ec"]["swoosh"])
        for slide in ("hook->split", "second->done"):
            self.assertFalse(seams[slide]["swoosh"], slide)
            self.assertNotIn("type", seams[slide], slide)
        self.assertFalse(seams["first->rest"]["swoosh"])
        self.assertEqual(seams["first->rest"]["type"], "hard")
        self.assertEqual(seams["first->rest"]["technique"], "dissolve")
        self.assertEqual(seams["done->three"]["type"], "hard")
        self.assertEqual(len(ledger["cues"]), 6)
        self.assertTrue(all(c["sound"] in ("pop", "laser", "click") for c in ledger["cues"]))

    def test_build_is_deterministic(self):
        d = self.project()
        self.assertEqual(self.run_in(d, "build.py").returncode, 0)
        first = open(os.path.join(d, "index.html"), encoding="utf-8").read()
        self.assertEqual(self.run_in(d, "build.py").returncode, 0)
        self.assertEqual(first, open(os.path.join(d, "index.html"), encoding="utf-8").read())

    def test_rejects_beat_outside_its_scene(self):
        d = self.project()
        # first-card is a beat of the first scene (sentence 3); a word from sentence 1 falls in hook, not first
        self.edit_cues(d, lambda c: c["beats"].update({"first-card": {"sentence": 1, "word": "Bạn"}}))
        self.rejects(d, "beat outside its scene")

    def test_rejects_scenes_out_of_order(self):
        d = self.project()
        self.edit_cues(d, lambda c: c["scenes"][2].update({"at": {"sentence": 2, "word": "Đừng"}}))
        self.rejects(d, "scenes not in order")

    def test_rejects_unknown_sound(self):
        d = self.project()
        self.edit_cues(d, lambda c: c["sfx"].append({"beat": "first-card", "sound": "whoosh"}))
        self.rejects(d, "each sfx needs beat")

    def test_rejects_anchor_word_not_in_sentence(self):
        d = self.project()
        self.edit_cues(d, lambda c: c["beats"].update({"ask-query": {"sentence": 8, "word": "zzz"}}))
        self.rejects(d, "anchor not found")

    def test_rejects_scene_id_ec(self):
        d = self.project()
        self.edit_cues(d, lambda c: c["scenes"][1].update({"id": "ec"}))
        self.rejects(d, "invalid scene id")

    def test_rejects_removed_open_seam(self):
        d = self.project()
        self.edit_cues(d, lambda c: c["scenes"][1].update({"in": "open"}))
        self.rejects(d, "invalid in")

    def test_rejects_unknown_caption_band(self):
        d = self.project()
        self.edit_cues(d, lambda c: c["scenes"][6].update({"band": "low"}))
        self.rejects(d, "band must be one of")

    def test_page_has_one_tail_pin_and_caption_container(self):
        d = self.project()
        self.assertEqual(self.run_in(d, "build.py").returncode, 0)
        self.assertEqual(self.run_in(d, "karaoke.py").returncode, 0)
        page = open(os.path.join(d, "index.html"), encoding="utf-8").read()
        self.assertEqual(page.count('id="kara"'), 1)
        self.assertEqual(page.count("tl.set({}, {}, 36.45);"), 1)
        self.assertNotIn("@@", page)

    def test_dark_look_reaches_index_and_captions(self):
        d = self.project()

        def dark(look):
            look["palette"].update(paper="#141617", surface="#1E2124", ink="#EDEDED")
            look["background"].update(kind="grid", color="#2F3439")
        self.edit_look(d, dark)
        self.assertEqual(self.run_in(d, "build.py").returncode, 0)
        self.assertEqual(self.run_in(d, "karaoke.py").returncode, 0)
        page = open(os.path.join(d, "index.html"), encoding="utf-8").read()
        self.assertIn("--paper:#141617;", page)
        self.assertIn("--surface:#1E2124;", page)
        self.assertIn("--bg-color:#2F3439;", page)
        self.assertIn("#bg { background-image:linear-gradient(var(--bg-color) 1px", page)
        self.assertIn('color: "#EDEDED"', page)  # caption.lit = ink, read by karaoke.py

    def test_page_pattern_follows_background_kind(self):
        rules = {"dots": "radial-gradient(circle, var(--bg-color) 3px",
                 "grid": "linear-gradient(var(--bg-color) 1px",
                 "gradient": "background:linear-gradient(180deg, var(--bg-color), var(--bg-to));",
                 "plain": "background:var(--bg-color);"}
        for kind, rule in rules.items():
            with self.subTest(kind=kind):
                d = self.project()
                self.edit_look(d, lambda look: look["background"].update(kind=kind))
                self.assertEqual(self.run_in(d, "build.py").returncode, 0)
                self.assertIn(rule, open(os.path.join(d, "index.html"), encoding="utf-8").read())

    def test_rejects_unknown_background_kind(self):
        d = self.project()
        self.edit_look(d, lambda look: look["background"].update(kind="stripes"))
        r = self.run_in(d, "build.py")
        self.assertNotEqual(r.returncode, 0, r.stdout)
        self.assertIn("look.json background.kind", r.stderr)

    def test_handwritten_text_uses_only_glyphs_caveat_has(self):
        d = self.project()
        self.assertEqual(self.run_in(d, "build.py").returncode, 0)
        page = open(os.path.join(d, "index.html"), encoding="utf-8").read()
        labels = re.findall(r'class="hand"[^>]*>([^<]*)</div>', page)
        self.assertEqual(len(labels), 6)
        for label in labels:
            with self.subTest(label=label):
                self.assertFalse(set(label) & CAVEAT_MISSING, label)

    def test_caveat_and_its_license_ship_with_the_project(self):
        d = self.project()
        self.assertTrue(os.path.exists(os.path.join(d, "assets", "fonts", "Caveat-latin-vietnamese.woff2")))
        self.assertTrue(os.path.exists(os.path.join(d, "assets", "fonts", "OFL-Caveat.txt")))
        self.assertEqual(self.run_in(d, "build.py").returncode, 0)
        page = open(os.path.join(d, "index.html"), encoding="utf-8").read()
        self.assertIn('font-family:"Caveat"', page)
        self.assertIn("assets/fonts/Caveat-latin-vietnamese.woff2", page)

    def test_timeline_uses_every_cue_beat_and_no_randomness(self):
        d = self.project()
        cues = json.load(open(os.path.join(d, "cues.json"), encoding="utf-8"))
        timeline = open(os.path.join(d, "parts", "timeline.js"), encoding="utf-8").read()
        for beat in cues["beats"]:
            with self.subTest(beat=beat):
                self.assertIn("@@t:%s@@" % beat, timeline)
        for name in ("Math.random", "Date.now", "performance.now", "fetch(", "http"):
            with self.subTest(name=name):
                for part in ("timeline.js", "scenes.part", "stage.part"):
                    self.assertNotIn(name, open(os.path.join(d, "parts", part), encoding="utf-8").read(), part)
        self.assertIn("tl.set({}, {}, @@end@@);", timeline)


if __name__ == "__main__":
    unittest.main()
