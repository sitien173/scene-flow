#!/usr/bin/env python3
# Tests for the macro3d branch of skills/scene-flow/scripts/build.py. One fixture project is built with
# tests/theme-fixture.sh; each case copies it, breaks one input, and runs build.py in the copy.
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
FIXTURE16 = None
TMP = None


def setUpModule():
    global FIXTURE, FIXTURE16, TMP
    TMP = tempfile.mkdtemp(prefix="macro3d-build-test-")
    subprocess.run(["bash", os.path.join(ROOT, "tests", "theme-fixture.sh"), TMP, "--theme", "macro3d"],
                   check=True, stdout=subprocess.DEVNULL)
    FIXTURE = os.path.join(TMP, "demo")
    subprocess.run(["bash", os.path.join(ROOT, "tests", "theme-fixture.sh"), os.path.join(TMP, "16x9"), "--theme", "macro3d",
                    "--format", "16x9"], check=True, stdout=subprocess.DEVNULL)
    FIXTURE16 = os.path.join(TMP, "16x9", "demo")


def tearDownModule():
    shutil.rmtree(TMP, ignore_errors=True)


def read(*parts):
    with open(os.path.join(*parts), encoding="utf-8") as f:
        return f.read()


class Macro3dBuild(unittest.TestCase):
    def project(self):
        d = tempfile.mkdtemp(dir=TMP)
        shutil.rmtree(d)
        shutil.copytree(FIXTURE, d, ignore=shutil.ignore_patterns("snapshots"))
        return d

    def build(self, d):
        return subprocess.run([sys.executable, "scripts/build.py"], cwd=d, capture_output=True, text=True,
                              env={**os.environ, "PYTHONIOENCODING": "utf-8"})

    def edit_vignettes(self, d, change):
        p = os.path.join(d, "vignettes.json")
        with open(p, encoding="utf-8") as f:
            data = json.load(f)
        change(data["vignettes"])
        with open(p, "w", encoding="utf-8") as f:
            json.dump(data, f, ensure_ascii=False)

    def rejects(self, d, problem, detail):
        r = self.build(d)
        self.assertNotEqual(r.returncode, 0, r.stdout)
        self.assertIn("vignettes.json " + problem, r.stderr)
        self.assertIn(detail, r.stderr)

    def test_valid_build_prints_table_and_ledger(self):
        d = self.project()
        r = self.build(d)
        self.assertEqual(r.returncode, 0, r.stderr)
        self.assertIn("macro3d vignette table:", r.stdout)
        kinds = dict(re.findall(r"^  (\w+)\s+\| (\w+)\s+\|", r.stdout, re.M))
        kinds.pop("vignette")   # the header row
        self.assertEqual(kinds, {"open": "open", "coat": "push", "head": "push", "bits": "cut", "track": "push",
                                 "far": "dissolve", "stack": "iris", "ssd": "zoom", "cells": "defocus", "loop": "blowout"})
        ledger = json.loads(read(d, "ledger.json"))
        # the end card cuts in after the kit's fade to black: a hard seam, no swoosh, no blurred entry
        self.assertEqual([(s["id"], s["type"], s["swoosh"], s["entry"]["axis"]) for s in ledger["seams"]],
                         [("macro->ec", "hard", False, "x")])
        self.assertEqual(ledger["vignettes"][2]["in"], {"kind": "push", "dur": 0.8, "occlude": True})
        # a boom BOOM_LEAD before the opening, the iris, the zoom's white frame and the blown-out cut
        v = {row["id"]: row["t"] for row in ledger["vignettes"]}
        booms = [c["t"] for c in ledger["cues"] if c["sound"] == "boom"]
        self.assertEqual(booms, [0.1, round(v["stack"] - 0.25, 3), round(v["ssd"] + 0.2 - 0.25, 3), round(v["loop"] - 0.25, 3)])
        self.assertTrue(all(b - a >= 3.0 for a, b in zip(booms, booms[1:])), booms)

    def test_captions_are_plain_cards(self):
        page = read(FIXTURE, "index.html")
        self.assertIn('class="kin"', page)
        self.assertNotIn('class="kw"', page)   # no per-word spans: no word lighting
        cards = re.findall(r'<span class="kin" id="ki\d+">([^<]*)</span>', page)
        self.assertTrue(cards)
        self.assertTrue(all(len(c.split()) <= 4 and len(c) <= 16 for c in cards), [c for c in cards if len(c) > 16])

    def test_bundled_bed_and_boom_are_mixed(self):
        self.assertTrue(os.path.isfile(os.path.join(FIXTURE, "assets", "audio", "bed.mp3")))
        self.assertTrue(os.path.isfile(os.path.join(FIXTURE, "assets", "audio", "sfx-boom.mp3")))
        cues = json.loads(read(FIXTURE, "sfx-cues.json"))
        self.assertEqual({c["sound"] for c in cues}, {"boom"})
        self.assertIn('id="music-bed"', read(FIXTURE, "index.html"))

    def test_invalid_transitions(self):
        def first_not_open(vs):
            vs[0]["in"] = {"kind": "cut"}

        def open_later(vs):
            vs[1]["in"] = {"kind": "open"}

        cases = {
            "must be one of cut, open, push, dissolve, iris, zoom, defocus, blowout": lambda vs: vs[1].update({"in": {"kind": "fly"}}),
            "has unknown fields": lambda vs: vs[3].update({"in": {"kind": "cut", "dur": 0.3}}),
            "in.dur must be between 0.40 and 1.60": lambda vs: vs[1].update({"in": {"kind": "push", "dur": 2.0}}),
            "in.dur must be between 0.13 and 0.50": lambda vs: vs[6].update({"in": {"kind": "iris", "dur": 1.0}}),
            "in.ease must be one of inOut, stop, soft, long": lambda vs: vs[1].update({"in": {"kind": "push", "ease": "linear"}}),
            "in.occlude must be": lambda vs: vs[1].update({"in": {"kind": "push", "occlude": "orange"}}),
            "only the first, opens": first_not_open,
            "and only the first": open_later,
        }
        for detail, change in cases.items():
            with self.subTest(detail=detail):
                d = self.project()
                self.edit_vignettes(d, change)
                self.rejects(d, "invalid transition", detail)

    def test_invalid_sfx(self):
        for sfx in ([{"beat": "layer", "sound": "swoosh"}], [{"beat": "nope", "sound": "boom"}], {"beat": "layer"}):
            with self.subTest(sfx=sfx):
                d = self.project()
                self.edit_vignettes(d, lambda vs: vs[1].update(sfx=sfx))
                self.rejects(d, "invalid sfx", "'coat'")

    def test_transition_too_long(self):
        d = self.project()
        self.edit_vignettes(d, lambda vs: vs[4].update({"in": {"kind": "blowout", "dur": 2.0}}))
        self.rejects(d, "transition too long", "'track'")

    def test_missing_module(self):
        d = self.project()
        os.remove(os.path.join(d, "vignettes", "head.js"))
        self.rejects(d, "missing vignette module", "head")

    def test_banned_api(self):
        targets = (os.path.join("vignettes", "head.js"), os.path.join("vignettes", "platter", "platter.js"),
                   os.path.join("assets", "macro3d", "kit", "seams.js"))
        for path in targets:
            for code in ("const x = Math['random']();", "// Date.now() would make frames depend on wall time",
                         "requestAnimationFrame(update);"):
                with self.subTest(path=path, code=code):
                    d = self.project()
                    with open(os.path.join(d, path), "a", encoding="utf-8") as f:
                        f.write("\n" + code + "\n")
                    self.rejects(d, "banned API", path)

    def test_rejects_bad_look_colour(self):
        d = self.project()
        p = os.path.join(d, "look.json")
        with open(p, encoding="utf-8") as f:
            data = json.load(f)
        data["palette"]["beam"] = "violet"
        with open(p, "w", encoding="utf-8") as f:
            json.dump(data, f)
        r = self.build(d)
        self.assertNotEqual(r.returncode, 0, r.stdout)
        self.assertIn("look.json palette.beam", r.stderr)


class Macro3dBuild16x9(unittest.TestCase):
    def test_page_is_1920x1080_with_plain_subtitles(self):
        page = read(FIXTURE16, "index.html")
        layout = read(FIXTURE16, "parts", "layout.css").strip()
        self.assertIn('data-width="1920" data-height="1080"', page)
        self.assertIn('<canvas id="macro3d-canvas" width="1920" height="1080"', page)
        self.assertIn("const WIDTH = 1920;\n        const HEIGHT = 1080;", page)
        self.assertIn(layout, page)
        self.assertIn('class="kin"', page)
        self.assertNotIn('class="kw"', page)
        self.assertNotIn("@@", page)


if __name__ == "__main__":
    unittest.main()
