#!/usr/bin/env python3
"""Check the generated timing manifest."""
from contextlib import contextmanager
import hashlib
import json
import os
from pathlib import Path
import runpy
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch
import wave

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "skills" / "scene-flow" / "scripts"))

import manifest
import settings


@contextmanager
def chdir(path):
    """contextlib.chdir needs Python 3.11; SKILL.md states 3.10 or later."""
    before = os.getcwd()
    os.chdir(path)
    try:
        yield
    finally:
        os.chdir(before)


class ManifestStorage(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        before = os.getcwd()
        self.addCleanup(os.chdir, before)
        os.chdir(directory.name)

    @unittest.skipIf(os.name == "nt", "POSIX file modes")
    def test_write_uses_normal_file_mode(self):
        before = os.umask(0o022)
        self.addCleanup(os.umask, before)
        manifest.write({"version": manifest.VERSION})
        self.assertEqual(Path(manifest.PATH).stat().st_mode & 0o777, 0o644)
        manifest.update("captions", [])
        self.assertEqual(Path(manifest.PATH).stat().st_mode & 0o777, 0o644)

    @unittest.skipIf(os.name == "nt", "symbolic links need privileges on Windows")
    def test_write_does_not_follow_a_planted_temp_link(self):
        victim = Path("victim.txt")
        victim.write_text("keep", encoding="utf-8")
        Path("src").mkdir()
        for name in (f".manifest.json.{os.getpid()}.tmp", "manifest.json.tmp"):
            (Path("src") / name).symlink_to(victim.resolve())
        manifest.write({"version": manifest.VERSION})
        self.assertEqual(victim.read_text(encoding="utf-8"), "keep")
        self.assertEqual(json.loads(Path(manifest.PATH).read_text(encoding="utf-8")), {"version": manifest.VERSION})

    def test_failed_write_raises_and_leaves_no_temp_file(self):
        manifest.write({"version": manifest.VERSION})
        before = Path(manifest.PATH).read_bytes()
        with self.assertRaises(TypeError):
            manifest.write({"x": object()})
        self.assertEqual(sorted(p.name for p in Path("src").iterdir()), ["manifest.json"])
        self.assertEqual(Path(manifest.PATH).read_bytes(), before)

    def test_write_leaves_no_temp_file(self):
        manifest.write({"version": manifest.VERSION})
        self.assertEqual(sorted(p.name for p in Path("src").iterdir()), ["manifest.json"])

    def test_update_requires_build(self):
        with self.assertRaisesRegex(SystemExit, r"^src/manifest\.json is missing: run build\.py first$"):
            manifest.update("captions", [])

    def test_update_changes_only_one_key(self):
        data = {"version": manifest.VERSION, "captions": [], "brand": {"slogan": "Slogan của bạn"}}
        manifest.write(data)
        path = Path(manifest.PATH)
        self.assertTrue(path.is_file(), "write did not create src/manifest.json")
        raw = path.read_text(encoding="utf-8")
        self.assertIn("Slogan của bạn", raw)
        self.assertEqual(list(json.loads(raw)), sorted(data))
        captions = [{"start": 0.3, "end": 0.6, "side": "top", "units": [{"text": "Đây", "t": 0.3}]}]
        manifest.update("captions", captions)
        self.assertEqual(manifest.load(), dict(data, captions=captions))


class ManifestPipeline(unittest.TestCase):
    def test_make_writes_complete_manifest(self):
        for theme in ("neon3d", "cleanui", "toon3d"):
            with self.subTest(theme=theme), tempfile.TemporaryDirectory() as directory:
                built = subprocess.run(["bash", str(ROOT / "tests/theme-fixture.sh"), directory, "--theme", theme],
                                       capture_output=True, text=True)
                self.assertEqual(built.returncode, 0, built.stderr)
                project = Path(directory) / "demo"
                raw = (project / manifest.PATH).read_bytes()
                self.assertEqual(built.stdout.strip().splitlines()[-1], hashlib.sha256(raw).hexdigest())
                data = json.loads(raw)
                ledger = json.loads((project / "ledger.json").read_text(encoding="utf-8"))
                self.assertFalse((project / "index.html").exists(), "make.sh must not write index.html")
                self.assertEqual(data["version"], 1)
                self.assertEqual(set(data), {"version", "fps", "width", "height", "end", "scenes", "t",
                                             "seams", "look", "brand", "theme", "captions", "audio"})
                self.assertEqual((data["fps"], data["width"], data["height"]), (30, 1080, 1920))
                self.assertEqual(data["seams"], ledger["seams"])
                scenes = data["scenes"]
                self.assertEqual(scenes[0]["start"], 0)
                for before, after in zip(scenes, scenes[1:]):
                    self.assertEqual(before["end"], after["start"])
                self.assertEqual(scenes[-1]["end"], data["end"])
                self.assertTrue(data["captions"], "captions are missing")
                for row in data["captions"]:
                    self.assertTrue(0 <= row["start"] < row["end"] <= data["end"], row)
                self.assertIn({"src": "audio/voiceover.mp3", "start": 0.0, "volume": 1.0, "loop": False}, data["audio"])
                if theme == "cleanui":
                    self.assertEqual(set(data["theme"]), {"slides", "bands", "media"})
                    self.assertTrue(data["t"], "resolved beats are missing")
                else:
                    self.assertEqual([{key: row[key] for key in ("id", "t", "end", "in")}
                                      for row in data["theme"]["vignettes"]], ledger["vignettes"])

    def test_caption_unit_times_are_syllable_starts(self):
        for fmt in ("9x16", "16x9"):
            with self.subTest(format=fmt), tempfile.TemporaryDirectory() as directory:
                built = subprocess.run(
                    ["bash", str(ROOT / "tests/theme-fixture.sh"), directory, "--theme", "cleanui", "--format", fmt],
                    capture_output=True, text=True,
                )
                self.assertEqual(built.returncode, 0, built.stderr)
                project = Path(directory) / "demo"
                syl = json.loads((project / "syl-times.json").read_text(encoding="utf-8"))
                data = json.loads((project / manifest.PATH).read_text(encoding="utf-8"))
                self.assertTrue(data["captions"], "captions are missing")
                syl_idx = 0
                for cap in data["captions"]:
                    for unit in cap["units"]:
                        n_words = len(unit["text"].split())
                        expected_start = float(syl[syl_idx]["s"])
                        self.assertEqual(
                            unit["t"], expected_start,
                            f"{fmt}: unit {unit['text']!r} has t={unit['t']}, expected syllable start {expected_start}",
                        )
                        syl_idx += n_words
                self.assertEqual(syl_idx, len(syl))


class LocalAsr(unittest.TestCase):
    def check_transcription(self, configured_cli, model, model_path):
        with tempfile.TemporaryDirectory(prefix="asr test ") as directory, chdir(directory):
            audio = Path("source audio.wav").resolve()
            audio.touch()
            script = ROOT / "skills" / "scene-flow" / "scripts" / "asr.py"
            expected_cli = configured_cli or "whisper-cli"

            def run(args, **kwargs):
                if args[0] == "ffmpeg":
                    self.assertEqual(args[args.index("-i") + 1], str(audio))
                    with wave.open(args[-1], "wb") as wav:
                        wav.setparams((1, 2, 16000, 0, "NONE", "not compressed"))
                        wav.writeframes(b"\0\0" * 19754)
                else:
                    self.assertEqual(args[0], expected_cli, "local ASR must invoke whisper-cli directly")
                    self.assertEqual(args[args.index("--model") + 1], model_path)
                    self.assertEqual(args[args.index("--language") + 1], "vi")
                    self.assertEqual(args[args.index("--max-len") + 1], "1")
                    self.assertIn("--split-on-word", args)
                    self.assertIn("--output-json", args)
                    output = Path(args[args.index("--output-file") + 1] + ".json")
                    output.write_text(json.dumps({"transcription": [
                        {"text": " Xin", "offsets": {"from": 120, "to": 340}},
                        {"text": " chào!", "offsets": {"from": 340, "to": 710}},
                    ]}), encoding="utf-8")
                return subprocess.CompletedProcess(args, 0)

            with (
                patch.object(sys, "argv", [str(script), model, str(audio), "--local"]),
                patch.object(sys, "path", sys.path.copy()),
                patch.object(settings, "get", {"WHISPER_CLI_PATH": configured_cli}.get),
                patch.object(subprocess, "run", side_effect=run),
                self.assertRaises(SystemExit) as exit_info,
            ):
                runpy.run_path(str(script), run_name="__main__")
            self.assertEqual(exit_info.exception.code, 0)
            data = json.loads(Path("asr-words.json").read_text(encoding="utf-8"))
            self.assertEqual(list(data), ["model", "language", "duration", "segments", "words"])
            self.assertGreater(data["duration"], data["words"][-1]["e"], "duration must include trailing silence")
            self.assertEqual(data, {"model": model, "language": "vi", "duration": 1.235, "segments": [],
                                    "words": [{"w": "Xin", "s": 0.12, "e": 0.34},
                                              {"w": "chào!", "s": 0.34, "e": 0.71}]})
            for word in data["words"]:
                self.assertEqual(list(word), ["w", "s", "e"])

    def test_configured_cli_and_named_model(self):
        self.check_transcription("/local tools/whisper-cli", "small", str(Path("models/ggml-small.bin")))

    def test_path_cli_and_explicit_model_path(self):
        model = str(Path("custom models/ggml-base.bin"))
        self.check_transcription(None, model, model)


if __name__ == "__main__":
    unittest.main()
