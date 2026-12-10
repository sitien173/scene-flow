#!/usr/bin/env python3
# Tests for the toon3d branch of skills/scene-flow/scripts/build.py. One fixture project is built with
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
    TMP = tempfile.mkdtemp(prefix="toon3d-build-test-")
    subprocess.run(["bash", os.path.join(ROOT, "tests", "theme-fixture.sh"), TMP, "--theme", "toon3d"],
                   check=True, stdout=subprocess.DEVNULL)
    FIXTURE = os.path.join(TMP, "demo")
    subprocess.run(["bash", os.path.join(ROOT, "tests", "theme-fixture.sh"), os.path.join(TMP, "16x9"), "--theme", "toon3d",
                    "--format", "16x9"], check=True, stdout=subprocess.DEVNULL)
    FIXTURE16 = os.path.join(TMP, "16x9", "demo")


def tearDownModule():
    shutil.rmtree(TMP, ignore_errors=True)


class Toon3dBuild(unittest.TestCase):
    def project(self):
        d = tempfile.mkdtemp(dir=TMP)
        shutil.rmtree(d)
        shutil.copytree(FIXTURE, d, ignore=shutil.ignore_patterns("snapshots", "node_modules"))
        return d

    def build(self, d):
        return subprocess.run([sys.executable, "scripts/build.py"], cwd=d, capture_output=True, text=True,
                              env={**os.environ, "PYTHONIOENCODING": "utf-8"})

    def edit_data(self, d, change):
        p = os.path.join(d, "vignettes.json")
        with open(p, encoding="utf-8") as f:
            data = json.load(f)
        change(data)
        with open(p, "w", encoding="utf-8") as f:
            json.dump(data, f, ensure_ascii=False)

    def edit_vignettes(self, d, change):
        self.edit_data(d, lambda data: change(data["vignettes"]))

    def rejects(self, d, problem, detail):
        r = self.build(d)
        self.assertNotEqual(r.returncode, 0, r.stdout)
        self.assertIn("vignettes.json " + problem, r.stderr)
        self.assertIn(detail, r.stderr)

    def test_valid_build_prints_table_ledger_and_light(self):
        d = self.project()
        r = self.build(d)
        self.assertEqual(r.returncode, 0, r.stderr)
        self.assertIn("toon3d vignette table:", r.stdout)
        kinds = dict(re.findall(r"^  (\w+)\s+\| (\w+)\s+\|", r.stdout, re.M))
        kinds.pop("vignette")   # the header row
        self.assertEqual(kinds, {"open": "move", "food": "move", "evap": "move", "pipe": "move", "squeeze": "cut",
                                 "condense": "move", "capillary": "move", "loop": "light", "end": "move"})
        with open(os.path.join(d, "ledger.json"), encoding="utf-8") as f:
            ledger = json.load(f)
        self.assertEqual([s["id"] for s in ledger["seams"]], ["toon->ec"])
        self.assertEqual(ledger["vignettes"][3]["in"], {"kind": "move", "dur": 0.8, "occlude": True})
        # a swoosh on the one hard cut; pops at least POP_GAP apart, the dropped one is printed
        cut = ledger["vignettes"][4]["t"]
        self.assertEqual([c["t"] for c in ledger["cues"] if c["sound"] == "swoosh"], [cut])
        pops = [c["t"] for c in ledger["cues"] if c["sound"] == "pop"]
        self.assertTrue(all(b - a >= 3.0 for a, b in zip(pops, pops[1:])), pops)
        self.assertIn("sfx: pop at", r.stdout)
        # the light state carries over: loop ramps day -> night, end stays at night
        with open(os.path.join(d, "src", "manifest.json"), encoding="utf-8") as f:
            rows = {row["id"]: row for row in json.load(f)["theme"]["vignettes"]}
        self.assertEqual(rows["loop"]["light"]["from"], {"time": "day", "dim": 1.0})
        self.assertEqual(rows["loop"]["light"]["to"]["time"], "night")
        self.assertEqual(rows["end"]["light"]["from"]["time"], "night")

    def test_key_words_are_marked_in_the_manifest(self):
        # karaoke.py KEYS: a unit that spells a key word gets "key": true; every other unit has no key field.
        keys = {"tủ lạnh", "hơi nóng", "dàn lạnh", "ga lạnh", "máy nén", "dàn nóng", "giảm áp", "lưng tủ"}
        with open(os.path.join(FIXTURE, "src", "manifest.json"), encoding="utf-8") as f:
            units = [u for cap in json.load(f)["captions"] for u in cap["units"]]
        spelled = [u for u in units if re.sub(r"[^\w\s]", "", u["text"].lower()) in keys]
        self.assertTrue(spelled, "the sample script holds no key word")
        self.assertTrue(all(u.get("key") is True for u in spelled), spelled)
        self.assertEqual([u for u in units if "key" in u], spelled)

    def test_invalid_transitions(self):
        def first_not_open(vs):
            vs[0]["in"] = {"kind": "move"}

        def open_later(vs):
            vs[1]["in"] = {"kind": "move", "open": True}

        cases = {
            "must be one of cut, move, light": lambda vs: vs[1].update({"in": {"kind": "fly"}}),
            "has unknown fields": lambda vs: vs[1].update({"in": {"kind": "cut", "dur": 0.3}}),
            "in.dur must be between 0.43 and 1.37": lambda vs: vs[1].update({"in": {"kind": "move", "dur": 2.0}}),
            "in.ease must be inOut or stop": lambda vs: vs[1].update({"in": {"kind": "move", "ease": "linear"}}),
            "in.occlude must be": lambda vs: vs[1].update({"in": {"kind": "move", "occlude": "orange"}}),
            "in.to must be one of day, dusk, night": lambda vs: vs[1].update({"in": {"kind": "light", "to": "noon"}}),
            "needs to (day, dusk or night) or dim": lambda vs: vs[1].update({"in": {"kind": "light"}}),
            "in.dim must be between 0.3 and 1.0": lambda vs: vs[1].update({"in": {"kind": "light", "dim": 0.1}}),
            "is the first vignette": first_not_open,
            "only the first vignette opens": open_later,
        }
        for detail, change in cases.items():
            with self.subTest(detail=detail):
                d = self.project()
                self.edit_vignettes(d, change)
                self.rejects(d, "invalid transition", detail)

    def test_invalid_start_light(self):
        d = self.project()
        self.edit_data(d, lambda data: data.update(light="noon"))
        self.rejects(d, "invalid light", "day, dusk, night")

    def test_invalid_sfx(self):
        for sfx in ([{"beat": "store", "sound": "ding"}], [{"beat": "nope", "sound": "pop"}], {"beat": "store"}):
            with self.subTest(sfx=sfx):
                d = self.project()
                self.edit_vignettes(d, lambda vs: vs[1].update(sfx=sfx))
                self.rejects(d, "invalid sfx", "'food'")

    def test_transition_too_long(self):
        d = self.project()

        def short_open(vs):
            vs[0].update({"in": {"kind": "move", "open": True, "dur": 3.0}, "beats": {}, "sfx": []})
            vs[1]["anchor"] = {"sentence": 1, "word": "nó"}
        self.edit_vignettes(d, short_open)
        self.rejects(d, "transition too long", "'open'")

    def test_missing_module(self):
        d = self.project()
        os.remove(os.path.join(d, "src", "vignettes", "pipe.tsx"))
        self.rejects(d, "missing vignette module", "pipe")

    def test_banned_api(self):
        targets = (os.path.join("src", "vignettes", "pipe.tsx"), os.path.join("src", "vignettes", "models", "fridge.tsx"))
        for path in targets:
            for code in ("const x = Math['random']();", "// Date.now() would make frames depend on wall time",
                         "requestAnimationFrame(update);"):
                with self.subTest(path=path, code=code):
                    d = self.project()
                    with open(os.path.join(d, path), "a", encoding="utf-8") as f:
                        f.write("\n" + code + "\n")
                    self.rejects(d, "banned API", path)

    def test_banned_api_in_remotion_vignette(self):
        for code in ("export const probe = () => performance.now();", "export const probe = () => Math.random();"):
            with self.subTest(code=code):
                d = self.project()
                os.makedirs(os.path.join(d, "src", "vignettes"), exist_ok=True)
                with open(os.path.join(d, "src", "vignettes", "probe.tsx"), "w", encoding="utf-8") as f:
                    f.write(code + "\n")
                self.rejects(d, "banned API", os.path.join("src", "vignettes", "probe.tsx"))

    def test_remotion_theme_sources_use_no_banned_api(self):
        # The Remotion theme and vignette sources must draw every frame from time alone.
        banned = re.compile(r"\b(useFrame|Math\.random|Date\.now|performance\.now|requestAnimationFrame)\b")
        src = os.path.join(ROOT, "skills", "scene-flow", "template", "themes", "toon3d", "src")
        for base, _, names in os.walk(src):
            for name in names:
                if name.endswith((".ts", ".tsx")):
                    path = os.path.join(base, name)
                    with open(path, encoding="utf-8") as f:
                        for number, line in enumerate(f, 1):
                            code = line.split("//", 1)[0]
                            with self.subTest(path=path, line=number):
                                self.assertIsNone(banned.search(code), line)

    def test_theme_css_has_no_contrast_bypass(self):
        # A gradient image on .sf-stage made scripts/check.mjs skip the contrast test. Text needs its own backing.
        path = os.path.join(ROOT, "skills", "scene-flow", "template", "themes", "toon3d", "src", "theme", "theme.css")
        with open(path, encoding="utf-8") as f:
            css = f.read()
        stage = re.search(r"\.sf-stage\s*\{[^}]*\}", css).group(0)
        self.assertNotIn("gradient", stage)
        key = re.search(r"\.kb-key\s*\{[^}]*\}", css).group(0)
        self.assertIn("var(--caption-key)", key, "key words take the key color of the look")

    def test_first_vignette_opens_with_the_crane(self):
        with open(os.path.join(FIXTURE, "vignettes.json"), encoding="utf-8") as f:
            first = json.load(f)["vignettes"][0]
        self.assertTrue(first["in"].get("open"), "the first vignette must open with the crane")
        self.assertEqual(first["in"]["kind"], "move")

    def test_rejects_bad_look_colour(self):
        d = self.project()
        p = os.path.join(d, "look.json")
        with open(p, encoding="utf-8") as f:
            look = json.load(f)
        look["palette"]["accent"] = "red"
        with open(p, "w", encoding="utf-8") as f:
            json.dump(look, f)
        r = self.build(d)
        self.assertNotEqual(r.returncode, 0, r.stdout)
        self.assertIn("look.json palette.accent", r.stderr)



class Toon3dBuild16x9(unittest.TestCase):
    def test_manifest_is_1920x1080_with_bottom_subtitles(self):
        with open(os.path.join(FIXTURE16, "src", "manifest.json"), encoding="utf-8") as f:
            manifest = json.load(f)
        self.assertEqual((manifest["width"], manifest["height"]), (1920, 1080))
        self.assertTrue(manifest["captions"])
        self.assertEqual({cue["side"] for cue in manifest["captions"]}, {"bottom"})
        self.assertFalse([u for cue in manifest["captions"] for u in cue["units"] if "key" in u], "plain subtitles carry no key")
        for name in ("parts", "index.html"):
            self.assertFalse(os.path.exists(os.path.join(FIXTURE16, name)), name)


if __name__ == "__main__":
    unittest.main()
