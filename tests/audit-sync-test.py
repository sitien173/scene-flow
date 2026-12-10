#!/usr/bin/env python3
"""Exercise audit-sync.py through its CLI: exit 0 when a cue is listed, 1 for no cue or a missing input, 2 for a bad range."""
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

sys.dont_write_bytecode = True

SCRIPT = Path(__file__).resolve().parents[1] / "skills/scene-flow/scripts/audit-sync.py"
MANIFEST = {"version": 1, "scenes": [{"id": "hook", "start": 0.0, "end": 5.0}, {"id": "ec", "start": 5.0, "end": 9.0}],
            "t": {"hook-claude": 1.5, "ec-logo": 6.0}}
ALIGNMENT = {"sentences": [{"text": "Câu một", "newA": 0.5, "newB": 2.5}, {"text": "Câu hai", "newA": 5.5, "newB": 7.0}]}


class AuditSync(unittest.TestCase):
    def project(self, manifest=True, alignment=True, asr=False):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        root = Path(tmp.name)
        if manifest:
            (root / "src").mkdir()
            (root / "src/manifest.json").write_text(json.dumps(MANIFEST), encoding="utf-8")
        if alignment:
            (root / "vo-alignment.json").write_text(json.dumps(ALIGNMENT), encoding="utf-8")
        if asr:
            (root / "asr-words.json").write_text(json.dumps({"words": [{"w": "Claude", "s": 1.4, "e": 1.7}]}), encoding="utf-8")
        return root

    def run_in(self, root, *args):
        return subprocess.run([sys.executable, "-I", str(SCRIPT), *args], cwd=root, text=True, capture_output=True)

    def test_exit_0_lists_every_cue_in_range(self):
        root = self.project(asr=True)
        result = self.run_in(root)
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn("hook-claude", result.stdout)
        self.assertIn("ec-logo", result.stdout)
        self.assertIn("Claude", result.stdout)
        narrow = self.run_in(root, "5", "9")
        self.assertEqual(narrow.returncode, 0, narrow.stderr)
        self.assertIn("ec-logo", narrow.stdout)
        self.assertNotIn("hook-claude", narrow.stdout)

    def test_exit_0_without_asr_file_says_so(self):
        result = self.run_in(self.project())
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn("asr-words.json not found", result.stdout)

    def test_exit_1_when_no_cue_is_in_range(self):
        result = self.run_in(self.project(), "20", "30")
        self.assertEqual(result.returncode, 1)
        self.assertIn("no cue", result.stderr)

    def test_exit_1_for_a_missing_input(self):
        for missing in ({"manifest": False}, {"alignment": False}):
            with self.subTest(missing=missing):
                result = self.run_in(self.project(**missing))
                self.assertEqual(result.returncode, 1)
                self.assertIn("not found", result.stderr)

    def test_exit_1_for_a_manifest_without_cues(self):
        root = self.project()
        (root / "src/manifest.json").write_text(json.dumps({"version": 1, "scenes": [], "t": {}}), encoding="utf-8")
        self.assertEqual(self.run_in(root).returncode, 1)

    def test_exit_2_for_an_invalid_range(self):
        root = self.project()
        for args in (["abc"], ["-1"], ["nan"], ["5", "1"], ["1", "2", "3"], ["1", "x"]):
            with self.subTest(args=args):
                result = self.run_in(root, *args)
                self.assertEqual(result.returncode, 2, result.stdout + result.stderr)
                self.assertIn("invalid range", result.stderr)

    def test_the_range_is_checked_before_the_inputs_load(self):
        result = self.run_in(self.project(manifest=False, alignment=False), "abc")
        self.assertEqual(result.returncode, 2, result.stderr)


if __name__ == "__main__":
    unittest.main()
