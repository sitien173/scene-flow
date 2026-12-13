#!/usr/bin/env python3
# Tests for the promptcanvas branch of skills/scene-flow/scripts/build.py. One fixture project is built with
# tests/theme-fixture.sh; each case copies it, breaks one input in cues.json or parts/, and runs build.py.
import json
import os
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
# the sample shots, in order: hook hookres menu size menures plan planres order orderres live board mark


def setUpModule():
    global FIXTURE, FIXTURE_RUN, FIXTURE16, FIXTURE16_RUN, TMP
    TMP = tempfile.mkdtemp(prefix="promptcanvas-build-test-")
    FIXTURE_RUN = subprocess.run(["bash", os.path.join(ROOT, "tests", "theme-fixture.sh"), TMP, "--theme", "promptcanvas"],
                                 capture_output=True, text=True)
    FIXTURE = os.path.join(TMP, "demo")
    FIXTURE16_RUN = subprocess.run(["bash", os.path.join(ROOT, "tests", "theme-fixture.sh"), os.path.join(TMP, "16x9"),
                                    "--theme", "promptcanvas", "--format", "16x9"], capture_output=True, text=True)
    FIXTURE16 = os.path.join(TMP, "16x9", "demo")


def tearDownModule():
    shutil.rmtree(TMP, ignore_errors=True)


class PromptcanvasBuild(unittest.TestCase):
    fixture, fixture_run, label = property(lambda self: FIXTURE), property(lambda self: FIXTURE_RUN), "promptcanvas"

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

    def edit_file(self, d, rel, old, new):
        p = os.path.join(d, rel)
        text = open(p, encoding="utf-8").read()
        self.assertIn(old, text)
        open(p, "w", encoding="utf-8").write(text.replace(old, new, 1))

    def rejects(self, d, detail):
        r = self.run_in(d, "build.py")
        self.assertNotEqual(r.returncode, 0, r.stdout)
        self.assertIn("cues.json", r.stderr)
        self.assertIn(detail, r.stderr)

    def test_valid_build_writes_shots_one_seam_and_swooshes(self):
        d = self.project()
        r = self.run_in(d, "build.py")
        self.assertEqual(r.returncode, 0, r.stderr)
        ledger = json.load(open(os.path.join(d, "ledger.json"), encoding="utf-8"))
        # one canvas clip and the end card: the camera moves are shots, not seams; the cut into the end card is silent
        self.assertEqual([(s["id"], s["type"], s["swoosh"]) for s in ledger["seams"]], [("canvas->ec", "hard", False)])
        shots = ledger["shots"]
        self.assertEqual([s["id"] for s in shots], ["hook", "hookres", "menu", "size", "menures", "plan", "planres", "order",
                                                    "orderres", "live", "board", "mark"])
        self.assertEqual(shots[0]["in"], "open")
        self.assertEqual(shots[9]["station"], "hook")
        self.assertEqual(shots[1]["dur"], 0.8)   # tilt: 24 frames at 30 fps
        for a, b in zip(shots, shots[1:]):
            self.assertEqual(a["end"], b["t"])
        # a swoosh at the start of each whip and zoom shot, and on no other move
        swooshes = sorted(c["t"] for c in ledger["cues"] if c["sound"] == "swoosh")
        self.assertEqual(swooshes, sorted(s["t"] for s in shots if s["in"] in ("whip", "zoom")))
        self.assertEqual(len(swooshes), 3)
        self.assertTrue(all(c["sound"] in ("pop", "laser", "click", "swoosh") for c in ledger["cues"]))
        page = open(os.path.join(d, "index.html"), encoding="utf-8").read()
        self.assertIn('const SHOTS = [{"id":"hook","kind":"prompt","in":"open"', page)
        self.assertNotIn("@@", page)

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

    def test_rejects_first_shot_that_is_not_a_prompt(self):
        d = self.project()
        self.edit_cues(d, lambda c: c["scenes"][0].update({"kind": "result"}))
        self.rejects(d, "invalid first scene")

    def test_rejects_unknown_kind(self):
        d = self.project()
        self.edit_cues(d, lambda c: c["scenes"][3].update({"kind": "poll"}))
        self.rejects(d, "invalid kind")

    def test_rejects_unknown_move(self):
        d = self.project()
        self.edit_cues(d, lambda c: c["scenes"][3].update({"in": "slide"}))
        self.rejects(d, "invalid in")

    def test_rejects_move_into_the_wrong_kind(self):
        d = self.project()
        self.edit_cues(d, lambda c: c["scenes"][1].update({"in": "lift"}))   # lift opens a prompt, hookres is a card
        self.rejects(d, "opens prompt, not result")

    def test_rejects_whip_that_stays_at_its_station(self):
        d = self.project()
        self.edit_cues(d, lambda c: c["scenes"][4].update({"in": "whip"}))   # menures stands at size's station
        self.rejects(d, "moves to another station")

    def test_rejects_tilt_after_a_card(self):
        d = self.project()
        self.edit_cues(d, lambda c: c["scenes"][4].update({"in": "tilt"}))   # menures follows the ask card size
        self.rejects(d, "raises the result of the prompt just before it")

    def test_rejects_station_on_a_prompt(self):
        d = self.project()
        self.edit_cues(d, lambda c: c["scenes"][2].update({"station": "hook"}))
        self.rejects(d, "invalid station")

    def test_rejects_station_that_is_not_an_earlier_prompt(self):
        d = self.project()
        self.edit_cues(d, lambda c: c["scenes"][9].update({"station": "order2"}))
        self.rejects(d, "station must name an earlier prompt")

    def test_rejects_second_overview(self):
        d = self.project()
        self.edit_cues(d, lambda c: (c["scenes"][9].update({"kind": "overview", "in": "overview"}), c["scenes"][9].pop("station")))
        self.rejects(d, "one overview per video")

    def test_rejects_band(self):
        d = self.project()
        self.edit_cues(d, lambda c: c["scenes"][2].update({"band": "top"}))
        self.rejects(d, "invalid band")

    def test_rejects_missing_card_element(self):
        d = self.project()
        self.edit_file(d, "parts/scenes.part", 'id="c-size"', 'id="c-sizes"')
        self.rejects(d, "missing shot element")

    def test_rejects_missing_station_element(self):
        d = self.project()
        self.edit_file(d, "parts/scenes.part", 'id="st-plan"', 'id="st-plans"')
        self.rejects(d, "missing shot element")

    def test_rejects_banned_api_in_the_kit(self):
        d = self.project()
        self.edit_file(d, "assets/promptcanvas/kit/motion.js", "const F = ", "const jitter = Math.random();\nconst F = ")
        self.rejects(d, "banned API")


class PromptcanvasBuild16x9(PromptcanvasBuild):
    fixture, fixture_run, label = (property(lambda self: FIXTURE16), property(lambda self: FIXTURE16_RUN),
                                   "promptcanvas --format 16x9")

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
