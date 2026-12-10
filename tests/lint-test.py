#!/usr/bin/env python3
"""Exercise lint through its CLI in minimal project fixtures."""
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest


LINT = Path(__file__).resolve().parents[1] / "skills/scene-flow/scripts/lint.py"


class LintTests(unittest.TestCase):
    def lint(self, code="", *, folder="scenes", version=1, filename="example.tsx"):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            source = root / "src" / folder
            source.mkdir(parents=True)
            if version is not None:
                (root / "src/manifest.json").write_text(
                    json.dumps({"version": version, "t": {"hook-claude": 0.3}}), encoding="utf-8"
                )
            if code:
                (source / filename).write_text(code, encoding="utf-8")
            return subprocess.run(
                [sys.executable, str(LINT)], cwd=root, text=True, capture_output=True
            )

    def check_error(self, code, message, **kwargs):
        result = self.lint(code, **kwargs)
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertIn("lint error: src/", result.stdout)
        self.assertIn(message, result.stdout)

    def test_bounce_ease(self):
        self.check_error('gsap.to(node, {ease: "bounce.out"});', "banned ease bounce.out")

    def test_elastic_ease(self):
        self.check_error('tl.from(node, {ease: "elastic.inOut(1, 0.3)"});', "banned ease elastic.inOut")

    def test_on_complete(self):
        self.check_error("gsap.to(node, {onComplete: done});", "GSAP callback onComplete")

    def test_on_update(self):
        self.check_error("tl.fromTo(node, {x: 0}, {onUpdate() { draw(); }});", "GSAP callback onUpdate")

    def test_on_start(self):
        self.check_error('gsap.from(node, {"onStart": begin});', "GSAP callback onStart")

    def test_random(self):
        self.check_error("const x = Math.random();", "Math.random")

    def test_clock(self):
        self.check_error("const time = Date.now();", "Date.now", folder="vignettes")

    def test_fetch(self):
        self.check_error('fetch ("/remote");', "fetch(", folder="vignettes")

    def test_missing_cue(self):
        self.check_error('const t = useCue("hook-missing");', "cue hook-missing is not in src/manifest.json")

    def test_manifest_version(self):
        result = self.lint(version=2)
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertIn("src/manifest.json version 2; expected 1", result.stdout)

    def test_raw_hex_warning(self):
        result = self.lint('const scene = <div style={{color: "#AABBCC"}} />;')
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertIn("raw color #AABBCC", result.stdout)
        self.assertIn("lint: 0 error(s), 1 warning(s)", result.stdout)

    def test_small_font_warning(self):
        result = self.lint('const scene = <div style={{fontSize: "39.5px"}} />;')
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertIn("font-size 39.5px is under 40px", result.stdout)
        self.assertIn("lint: 0 error(s), 1 warning(s)", result.stdout)

    def test_clean_scene_ignores_comments(self):
        result = self.lint(
            """
            // Math.random(); gsap.to(node, {ease: "bounce.out"});
            /* fetch("/remote"); */
            const event = {onComplete: done};
            const cue = useCue('hook-claude');
            const scene = <div style={{fontSize: 40}} />;
            """,
        )
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertIn("lint: 0 error(s), 0 warning(s)", result.stdout)

    def test_vignette_does_not_get_scene_warnings(self):
        result = self.lint('const style = {color: "#abc", fontSize: 10};', folder="vignettes")
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertIn("lint: 0 error(s), 0 warning(s)", result.stdout)

    def test_ts_files_are_linted(self):
        for folder in ("scenes", "vignettes"):
            with self.subTest(folder=folder):
                self.check_error('gsap.to(node, {ease: "bounce.out"});', "banned ease bounce.out",
                                 folder=folder, filename="example.ts")

    def test_manifest_version_must_be_1(self):
        result = self.lint(version=2)
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertIn("src/manifest.json version 2; expected 1", result.stdout)

    def test_missing_manifest_is_an_error(self):
        result = self.lint("Date.now();", version=None)
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertIn("lint error: src/manifest.json", result.stdout)


if __name__ == "__main__":
    unittest.main()
