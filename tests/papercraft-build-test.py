#!/usr/bin/env python3
# Tests for the papercraft branch of skills/scene-flow/scripts/build.py and the papercraft kit's hinge tables. One fixture
# project is built with tests/theme-fixture.sh; each case copies it, breaks one input, and runs build.py in the copy.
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
KIT = os.path.join(ROOT, "skills", "scene-flow", "assets", "papercraft", "kit")
FIXTURE = None
FIXTURE16 = None
TMP = None


def setUpModule():
    global FIXTURE, FIXTURE16, TMP
    TMP = tempfile.mkdtemp(prefix="papercraft-build-test-")
    subprocess.run(["bash", os.path.join(ROOT, "tests", "theme-fixture.sh"), TMP, "--theme", "papercraft"],
                   check=True, stdout=subprocess.DEVNULL)
    FIXTURE = os.path.join(TMP, "demo")
    subprocess.run(["bash", os.path.join(ROOT, "tests", "theme-fixture.sh"), os.path.join(TMP, "16x9"), "--theme",
                    "papercraft", "--format", "16x9"], check=True, stdout=subprocess.DEVNULL)
    FIXTURE16 = os.path.join(TMP, "16x9", "demo")


def tearDownModule():
    shutil.rmtree(TMP, ignore_errors=True)


class PapercraftBuild(unittest.TestCase):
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

    def test_valid_build_prints_table_and_paper_cues(self):
        d = self.project()
        r = self.build(d)
        self.assertEqual(r.returncode, 0, r.stderr)
        self.assertIn("papercraft vignette table:", r.stdout)
        kinds = dict(re.findall(r"^  (\w+)\s+\| (\w+)\s+\|", r.stdout, re.M))
        kinds.pop("vignette")   # the header row
        self.assertEqual(kinds, {"open": "open", "sun": "glide", "cloud": "glide", "rain": "fold", "flow": "cut",
                                 "loop": "glide"})
        with open(os.path.join(d, "ledger.json"), encoding="utf-8") as f:
            ledger = json.load(f)
        self.assertEqual([s["id"] for s in ledger["seams"]], ["paper->ec"])
        vs = ledger["vignettes"]
        self.assertEqual(vs[2]["in"], {"kind": "glide", "dur": 1.4})
        cues = [(c["t"], c["sound"]) for c in ledger["cues"]]
        self.assertTrue(set(s for _, s in cues) <= {"flap", "slap", "rustle"}, cues)
        # the open flap when the first pieces stand, the fold slap when the old pieces land, the fold flap after
        self.assertIn((round(vs[0]["t"] + 0.33, 3), "flap"), cues)
        rain = vs[3]
        self.assertIn((round(rain["t"] + 0.6, 3), "slap"), cues)
        self.assertIn((round(rain["t"] + 0.2 * rain["in"]["dur"] + 0.91, 3), "flap"), cues)
        times = [t for t, _ in cues]
        self.assertTrue(all(b - a >= 0.5 for a, b in zip(times, times[1:])), cues)

    def test_invalid_transitions(self):
        def first_not_open(vs):
            vs[0]["in"] = {"kind": "glide"}

        def open_later(vs):
            vs[1]["in"] = {"kind": "open"}

        cases = {
            "in.kind must be one of cut, open, glide, fold": lambda vs: vs[1].update({"in": {"kind": "light"}}),
            "has unknown fields": lambda vs: vs[1].update({"in": {"kind": "cut", "dur": 0.3}}),
            "has unknown fields ease": lambda vs: vs[1].update({"in": {"kind": "glide", "ease": "inOut"}}),
            "in.dur must be between 0.60 and 2.50": lambda vs: vs[1].update({"in": {"kind": "glide", "dur": 3.0}}),
            "in.dur must be between 1.00 and 2.00": lambda vs: vs[3].update({"in": {"kind": "fold", "dur": 0.6}}),
            "the first vignette, and only the first": first_not_open,
            "only the first, opens": open_later,
        }
        for detail, change in cases.items():
            with self.subTest(detail=detail):
                d = self.project()
                self.edit_vignettes(d, change)
                self.rejects(d, "invalid transition", detail)

    def test_missing_open_defaults_to_open(self):
        d = self.project()
        self.edit_vignettes(d, lambda vs: vs[0].pop("in"))
        r = self.build(d)
        self.assertEqual(r.returncode, 0, r.stderr)
        self.assertRegex(r.stdout, r"(?m)^  open\s+\| open\s+\|")

    def test_transition_too_long(self):
        d = self.project()
        # cloud now starts on its last word, so its 1.4 s glide is more than 60% of it
        self.edit_vignettes(d, lambda vs: vs[2].update(anchor={"sentence": 3, "word": "mây"}))
        self.rejects(d, "transition too long", "'cloud' glide of 1.40s")

    def test_beat_outside_its_vignette(self):
        d = self.project()
        self.edit_vignettes(d, lambda vs: vs[1]["beats"].update(warm={"sentence": 3, "word": "mây"}))
        self.rejects(d, "beat outside its vignette", "'sun'")

    def test_invalid_sfx(self):
        for sfx in ([{"beat": "warm", "sound": "swoosh"}], [{"beat": "nope", "sound": "flap"}], {"beat": "warm"}):
            with self.subTest(sfx=sfx):
                d = self.project()
                self.edit_vignettes(d, lambda vs: vs[1].update(sfx=sfx))
                self.rejects(d, "invalid sfx", "'sun'")

    def test_author_sfx_too_close(self):
        d = self.project()

        def twice(vs):
            vs[2]["beats"].update(a={"sentence": 3, "word": "mây"})
            vs[2]["sfx"].append({"beat": "a", "sound": "flap"})
        self.edit_vignettes(d, twice)
        self.rejects(d, "sfx too close", "paper sounds need 0.5 s")

    def test_automatic_cue_near_author_sfx_is_dropped(self):
        d = self.project()

        def first_word(vs):
            vs[0]["beats"].update(first={"sentence": 1, "word": "Nước"})
            vs[0]["sfx"] = [{"beat": "first", "sound": "rustle"}]
        self.edit_vignettes(d, first_word)
        r = self.build(d)
        self.assertEqual(r.returncode, 0, r.stderr)
        self.assertRegex(r.stdout, r"sfx: flap at 0\.\d+ dropped, within 0\.5 s")
        with open(os.path.join(d, "ledger.json"), encoding="utf-8") as f:
            cues = json.load(f)["cues"]
        self.assertEqual([c["sound"] for c in cues if c["t"] < 0.9], ["rustle"])

    def test_missing_module(self):
        d = self.project()
        os.remove(os.path.join(d, "vignettes", "rain.js"))
        self.rejects(d, "missing vignette module", "rain")

    def test_banned_api(self):
        targets = (os.path.join("vignettes", "rain.js"), os.path.join("vignettes", "valley", "valley.js"),
                   os.path.join("assets", "papercraft", "kit", "fx.js"))
        for path in targets:
            for code in ("const x = Math['random']();", "// performance.now() would make frames depend on wall time",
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
            look = json.load(f)
        look["palette"]["accent"] = "red"
        with open(p, "w", encoding="utf-8") as f:
            json.dump(look, f)
        r = self.build(d)
        self.assertNotEqual(r.returncode, 0, r.stdout)
        self.assertIn("look.json palette.accent", r.stderr)


class PapercraftBuild16x9(unittest.TestCase):
    def test_page_is_1920x1080_with_plain_subtitles(self):
        with open(os.path.join(FIXTURE16, "index.html"), encoding="utf-8") as f:
            page = f.read()
        with open(os.path.join(FIXTURE16, "parts", "layout.css"), encoding="utf-8") as f:
            layout = f.read().strip()
        self.assertIn('data-width="1920" data-height="1080"', page)
        self.assertIn('<canvas id="papercraft-canvas" width="1920" height="1080"', page)
        self.assertIn("const WIDTH = 1920;", page)
        self.assertIn(layout, page)
        self.assertIn('class="kin"', page)
        self.assertNotIn('class="kw"', page)
        self.assertNotIn("@@", page)


NODE_CHECK = r"""
const { flapAt, HZ, BUCKETS } = await import(process.argv[2] + "/flap.js");
const { FlapSpring } = await import(process.argv[2] + "/paper-motion.js");
const times = Array.from({ length: 200 }, (_, i) => -0.2 + i * 0.0173);
const sizes = [0.12, 0.3, 0.45, 0.7];
const read = order => order.flatMap(t => sizes.flatMap(s => [flapAt(t, s, true), flapAt(t, s, false)]));
const fwd = read(times), back = read([...times].reverse()).reverse();
const same = fwd.every((x, i) => Object.is(x, back[sizes.length * 2 * Math.floor(i / (sizes.length * 2)) + (sizes.length * 2 - 1 - i % (sizes.length * 2))]));
let worst = 0;
for (const size of BUCKETS) for (const up of [true, false]) {
  const s = new FlapSpring({ p: up ? 0 : 1, size });
  s.set(up ? 1 : 0);
  for (let n = 1; n <= HZ * 3; n++) worst = Math.max(worst, Math.abs(s.step(1 / HZ) - flapAt(n / HZ, size, up)));
}
console.log(JSON.stringify({ same, worst, up: flapAt(1.2, 0.4, true), down: flapAt(1.2, 0.4, false) }));
"""


class PapercraftHinge(unittest.TestCase):
    def test_flap_at_is_pure_and_matches_flap_spring(self):
        with tempfile.NamedTemporaryFile("w", suffix=".mjs", delete=False, encoding="utf-8") as f:
            f.write(NODE_CHECK)
        try:
            kit = "file://" + KIT.replace(os.sep, "/")
            r = subprocess.run(["node", f.name, kit], capture_output=True, text=True)
        finally:
            os.remove(f.name)
        self.assertEqual(r.returncode, 0, r.stderr)
        got = json.loads(r.stdout.strip().splitlines()[-1])
        self.assertTrue(got["same"], "flapAt depends on call order")
        self.assertLess(got["worst"], 1e-9)
        self.assertAlmostEqual(got["up"], 1.0, delta=0.02)    # a rise is still by about 1.05 s
        self.assertAlmostEqual(got["down"], 0.0, delta=0.02)  # a fold lies flat by about 0.67 s


if __name__ == "__main__":
    unittest.main()
