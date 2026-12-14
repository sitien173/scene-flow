#!/usr/bin/env python3
import json
import shutil
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

ROOT = Path(__file__).resolve().parent.parent
SCRIPT = ROOT / 'skills/style-sampling/scripts/new-episode.py'
TEMPLATES = ('everyday-science/how-things-work', 'ai-workflow-explainers/tool-workflows', 'tech-explainers/neon-vignettes', 'paper-explainers/research-papers')

class NewEpisode(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.project = Path(self.tmp.name) / 'video'

    def run_new(self, *args):
        return subprocess.run([sys.executable, str(SCRIPT), str(self.project), *args], capture_output=True, text=True)

    def test_missing_and_unknown_template_list_choices(self):
        for args in ((), ('--template', 'unknown/nope')):
            with self.subTest(args=args):
                result = self.run_new(*args)
                self.assertNotEqual(result.returncode, 0)
                for template in TEMPLATES:
                    self.assertIn(template, result.stderr)

    def test_collision_rejected_and_incomplete_series_not_listed(self):
        skills = Path(self.tmp.name) / 'skills'
        script = skills / 'style-sampling/scripts/new-episode.py'
        script.parent.mkdir(parents=True)
        shutil.copy2(SCRIPT, script)
        kit = skills / 'style-sampling/templates/sample/series/complete/kit'
        (kit / 'parts').mkdir(parents=True)
        (kit / 'kit.json').write_text('{"scene_format":"cues","three":false}')
        (kit / 'parts/head.part').write_text('kit')
        shutil.copytree(ROOT / 'skills/scene-flow', skills / 'scene-flow')
        (kit.parent.parent / 'incomplete').mkdir()
        result = subprocess.run([sys.executable, str(script), str(self.project), '--template', 'sample/complete'], capture_output=True, text=True)
        self.assertNotEqual(result.returncode, 0)
        self.assertIn('head.part', result.stderr)
        self.assertFalse(self.project.exists())
        help_result = subprocess.run([sys.executable, str(script), '--help'], capture_output=True, text=True)
        self.assertIn('sample/complete', help_result.stdout)
        self.assertNotIn('sample/incomplete', help_result.stdout)

    def test_old_project_rejected(self):
        self.assertEqual(self.run_new('--template', TEMPLATES[0]).returncode, 0)
        (self.project / 'meta.json').write_text(json.dumps({'theme': 'legacy'}))
        result = subprocess.run([sys.executable, 'scripts/build.py'], cwd=self.project, capture_output=True, text=True)
        self.assertNotEqual(result.returncode, 0)
        self.assertIn('this project was made by an older scene-flow release; use that release to change it', result.stderr)

    def test_overlay_and_metadata(self):
        for template in TEMPLATES:
            with self.subTest(template=template):
                project = self.project / template.split('/')[0]
                result = subprocess.run([sys.executable, str(SCRIPT), str(project), '--template', template, '--format', '16x9'], capture_output=True, text=True)
                self.assertEqual(result.returncode, 0, result.stderr)
                kit = ROOT / 'skills/style-sampling/templates' / template.split('/')[0] / 'series' / template.split('/')[1] / 'kit'
                for path in (kit / '16x9').rglob('*'):
                    if path.is_file():
                        self.assertEqual(path.read_bytes(), (project / path.relative_to(kit / '16x9')).read_bytes())
                meta = json.loads((project / 'meta.json').read_text())
                self.assertNotIn('theme', meta)
                self.assertEqual(meta['scene_format'], 'cues' if template in (TEMPLATES[1], TEMPLATES[3]) else 'vignettes')
                self.assertEqual(meta.get('vignette_kit', 'toon3d'), 'neon3d' if template == TEMPLATES[2] else 'toon3d')

    def test_author_script_survives_force(self):
        self.assertEqual(self.run_new('--template', TEMPLATES[0]).returncode, 0)
        script = self.project / 'SCRIPT.md'
        script.write_text('author script')
        self.assertEqual(self.run_new('--template', TEMPLATES[0], '--force').returncode, 0)
        self.assertEqual(script.read_text(), 'author script')

if __name__ == '__main__':
    unittest.main()
