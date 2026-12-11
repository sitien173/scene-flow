#!/usr/bin/env python3
"""Exercise render-colab.py: the upload lists no secret or symlink, and every skipped path is printed."""
import importlib.util
import io
import json
import os
from pathlib import Path
import subprocess
import sys
import tarfile
import tempfile
import unittest
from unittest import mock

sys.dont_write_bytecode = True

SCRIPT = Path(__file__).resolve().parents[1] / "skills/scene-flow/scripts/render-colab.py"

# Files under the allowed folders that never upload, and are reported. The first group are exact secret names, the
# second group has no render suffix, so the location rule drops it.
SKIPPED = [
    ".env", ".env.local", ".npmrc", "id_rsa", "server.pem", "private.key",
    "src/.env", "src/deep/nested/.env.production", "src/.NPMRC",
    "assets/id_rsa", "assets/id_ed25519.pub", "assets/keys/id_ecdsa", "assets/keys/server.pem",
    "assets/a/b/c/private.key", "assets/a/b/c/.env", "assets/deep/dir/.netrc", ".pypirc",
    "assets/keystore.jks", "assets/cert.p12", "assets/cert.pfx", "public/nested/.npmrc",
    "assets/key.json", "assets/auth.json", "assets/gcp-sa.json", "assets/secrets/prod.json",
    "assets/service-account-credentials.json", "assets/client_secret.json", "assets/api-token.txt",
    "assets/deep/my_SECRET_notes.md", "assets/credentials.ts/data.json", "src/credentials.json",
]
# Folders that are never traversed: the folder is reported and nothing inside is listed.
SKIPPED_DIRS = {"assets/.env": "a.png", "assets/.env.d": "b.png", "assets/.ssh": "c.png", "public/.aws": "d.png",
                "assets/.gnupg": "e.png", "assets/.git": "f.png"}
# Files that are not on the allowlist at the project root. They never upload, and nothing reports them.
NOT_LISTED = ["credentials.json", "notes.txt", "remotion.config.mjs", "tsconfig.build.json"]
# Names that look like secrets but sit at an allowed location with an allowed suffix: they belong in the render.
KEPT = ["src/secret-vault.tsx", "src/credential-form.tsx", "assets/fonts/id_font.woff2", "assets/img/token-badge.png",
        "assets/fonts/Secret-Sans.woff2", "assets/audio/secret-theme.mp3", "assets/models/credential-desk.glb",
        "src/token.ts", "assets/models/model.json", "src/scenes/hook.tsx", "assets/tokens/logo.png",
        "assets/credentials.ts/x.png", "src/manifest.json", "assets/audio/voiceover.mp3", "assets/logos/logo.png",
        "package.json", "package-lock.json", "tsconfig.json", "remotion.config.ts", "src/style.css"]
MANIFEST = {
    "fps": 30, "end": 10,
    "audio": [{"src": "audio/voiceover.mp3", "start": 0, "volume": 1, "loop": False}],
    "brand": {"name": "x", "logo": "assets/logos/logo.png", "slogan": ""},
    "theme": {"media": {"s1": ["assets/img/token-badge.png", None], "s2": ["https://example.com/clip.mp4", 0]}},
    "look": {},
}


def plant(root, relative, text="x"):
    path = root / relative
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(text, encoding="utf-8")


def write_manifest(root, data):
    (root / "src/manifest.json").write_text(json.dumps(data), encoding="utf-8")


def make_project(root):
    for relative in SKIPPED + KEPT + NOT_LISTED:
        plant(root, relative)
    for folder, name in SKIPPED_DIRS.items():
        plant(root, folder + "/" + name)
    write_manifest(root, MANIFEST)
    (root / "node_modules/pkg").mkdir(parents=True)
    plant(root, "node_modules/pkg/index.js")
    outside = root.parent / "outside.txt"
    outside.write_text("outside", encoding="utf-8")
    (root / "src/link.tsx").symlink_to(outside)
    (root / "assets/link.png").symlink_to(outside)
    (root / "assets/linked-dir").symlink_to(root.parent, target_is_directory=True)


def load_module():
    spec = importlib.util.spec_from_file_location("render_colab", SCRIPT)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def dry_run(project, home):
    return subprocess.run([sys.executable, "-I", str(SCRIPT), str(project), "--dry-run"],
                          text=True, capture_output=True, env={"HOME": str(home), "PATH": os.environ["PATH"]})


@unittest.skipIf(os.name == "nt", "the fixture uses symbolic links and a shell stub")
class RenderColabUpload(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.tmp = Path(tmp.name)
        self.project = self.tmp / "project"
        self.project.mkdir()
        make_project(self.project)
        self.home = self.tmp / "home"
        self.home.mkdir()

    def assert_skips_reported(self, text, source=True):
        for relative in SKIPPED + list(SKIPPED_DIRS) + ["node_modules", "src/link.tsx", "assets/link.png", "assets/linked-dir"]:
            if not source and relative.startswith("src/"):
                continue
            self.assertIn("skipped: " + relative + " ", text, relative)

    def assert_upload_clean(self, listed):
        for relative in SKIPPED + NOT_LISTED + ["src/link.tsx", "assets/link.png", "assets/linked-dir"]:
            self.assertNotIn(relative, listed)
        for folder, name in SKIPPED_DIRS.items():
            self.assertNotIn(folder + "/" + name, listed)
        for relative in KEPT:
            self.assertIn(relative, listed)

    def real_run(self, module):
        """A real run with the session start mocked. Returns the recorded commands and the colab_binary mock."""
        calls = []
        with mock.patch.object(module, "run", lambda command, *, cwd=None: calls.append(command)), \
                mock.patch.object(module, "colab_binary", return_value="/bin/true") as binary, \
                mock.patch("sys.stderr", new_callable=io.StringIO) as err:
            try:
                module.render_colab(self.project, self.tmp / "out.mp4", None)
                raised = None
            except SystemExit as error:
                raised = str(error)
        return calls, binary, raised, err.getvalue()

    def test_dry_run_lists_the_allowlist_and_prints_skipped_paths(self):
        result = dry_run(self.project, self.home)
        self.assertEqual(result.returncode, 0, result.stderr)
        listed = [line.strip() for line in result.stdout.splitlines() if line.startswith("  ")]
        self.assert_upload_clean(listed)
        self.assertNotIn("skipped:", result.stdout)
        self.assertIn("skipped: src/credentials.json ", result.stderr)
        for relative in SKIPPED_DIRS:
            self.assertIn("skipped: " + relative + " ", result.stderr)

    def test_a_json_file_under_src_stops_a_real_run_before_any_session(self):
        module = load_module()
        for relative in ("src/auth.json", "src/tokens.json", "src/credentials/data.ts.json", "src/data/notes.txt"):
            with self.subTest(relative=relative):
                plant(self.project, relative)
                calls, binary, raised, err = self.real_run(module)
                self.assertEqual(calls, [])
                binary.assert_not_called()
                self.assertIn(relative, raised)
                self.assertIn("assets/", raised)
                self.assertIn("skipped: " + relative + " ", err)

    def test_dry_run_reports_a_json_file_under_src_and_returns_0(self):
        plant(self.project, "src/auth.json")
        result = dry_run(self.project, self.home)
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn("skipped: src/auth.json ", result.stderr)
        self.assertIn("src/auth.json", result.stdout)

    def test_a_manifest_with_a_missing_media_file_stops_a_real_run_before_any_session(self):
        module = load_module()
        for relative in ("src/link.tsx", ) + tuple(r for r in SKIPPED if r.startswith("src/")):
            (self.project / relative).unlink()
        for field, data in (("audio", {"audio": [{"src": "audio/missing.mp3"}]}),
                            ("logo", {"brand": {"logo": "assets/logos/gone.png"}}),
                            ("media", {"theme": {"media": {"s1": ["assets/video/gone.mp4", 0]}}})):
            with self.subTest(field=field):
                write_manifest(self.project, {**MANIFEST, **data})
                calls, binary, raised, _ = self.real_run(module)
                self.assertEqual(calls, [])
                binary.assert_not_called()
                path = {"audio": "assets/audio/missing.mp3", "logo": "assets/logos/gone.png",
                        "media": "assets/video/gone.mp4"}[field]
                self.assertIn(path, raised)

    def test_a_media_file_that_the_rules_drop_counts_as_missing(self):
        module = load_module()
        for relative in ("src/link.tsx", ) + tuple(r for r in SKIPPED if r.startswith("src/")):
            (self.project / relative).unlink()
        write_manifest(self.project, {**MANIFEST, "audio": [{"src": "keys/server.pem"}]})
        calls, _, raised, _ = self.real_run(module)
        self.assertEqual(calls, [])
        self.assertIn("assets/keys/server.pem", raised)

    def test_dry_run_reports_missing_and_present_manifest_media_and_returns_0(self):
        write_manifest(self.project, {**MANIFEST, "audio": [{"src": "audio/voiceover.mp3"}, {"src": "audio/missing.mp3"}]})
        result = dry_run(self.project, self.home)
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn("Manifest media present: assets/audio/voiceover.mp3", result.stdout)
        self.assertIn("Manifest media missing: assets/audio/missing.mp3", result.stdout)

    def test_scan_applies_the_location_rules(self):
        module = load_module()
        found, _ = module.scan_project(self.project)
        listed = {path.as_posix() for path in found}
        self.assertIn("assets/tokens/logo.png", listed)
        self.assertIn("assets/credentials.ts/x.png", listed)
        self.assertNotIn("assets/credentials.ts/data.json", listed)
        self.assertIn("src/secret-vault.tsx", listed)
        self.assertIn("assets/fonts/id_font.woff2", listed)
        self.assertFalse(hasattr(module, "SECRET_WORDS"))

    def clean_src(self):
        for relative in [r for r in SKIPPED if r.startswith("src/")] + ["src/link.tsx"]:
            (self.project / relative).unlink()

    def test_a_real_run_scans_once_and_the_archive_holds_exactly_the_checked_list(self):
        module = load_module()
        self.clean_src()
        scans = []
        real_scan = module.scan_project

        def spy_scan(project):
            scans.append(real_scan(project))
            return scans[-1]

        stub = self.tmp / "colab"
        stub.write_text('#!/bin/sh\nif [ "$1" = download ]; then for last; do :; done; echo mp4 > "$last"; fi\nexit 0\n')
        stub.chmod(0o755)
        archived = []
        real_run = module.run

        def spy_run(command, *, cwd=None):
            if len(command) > 1 and command[1] == "upload":
                with tarfile.open(command[4]) as bundle:
                    archived.extend(name.removeprefix("project/") for name in bundle.getnames())
            return real_run(command, cwd=cwd)

        with mock.patch.object(module, "scan_project", spy_scan), mock.patch.object(module, "run", spy_run), \
                mock.patch.object(module, "colab_binary", return_value=str(stub)), \
                mock.patch("sys.stderr", new_callable=io.StringIO), mock.patch("sys.stdout", new_callable=io.StringIO):
            module.render_colab(self.project, self.tmp / "out.mp4", None)
        self.assertEqual(len(scans), 1)
        self.assertEqual(archived, [path.as_posix() for path in scans[0][0]])

    def run_with_change_after_scan(self, change):
        """A real run where change(project) alters a checked file after the scan. Returns the calls and the error."""
        module = load_module()
        self.clean_src()
        real_scan = module.scan_project

        def scan_then_change(project):
            result = real_scan(project)
            change(project)
            return result

        calls = []
        with mock.patch.object(module, "scan_project", scan_then_change), \
                mock.patch.object(module, "run", lambda command, *, cwd=None: calls.append(command)), \
                mock.patch.object(module, "colab_binary", return_value="/bin/true"), \
                mock.patch("sys.stderr", new_callable=io.StringIO), mock.patch("sys.stdout", new_callable=io.StringIO):
            with self.assertRaises(RuntimeError) as raised:
                module.render_colab(self.project, self.tmp / "out.mp4", None)
        return calls, str(raised.exception)

    def test_a_checked_file_replaced_by_a_symlink_stops_a_real_run_before_any_session(self):
        def change(project):
            target = project / "src/scenes/hook.tsx"
            target.unlink()
            target.symlink_to(self.tmp / "outside.txt")
        calls, message = self.run_with_change_after_scan(change)
        self.assertEqual(calls, [])
        self.assertIn("src/scenes/hook.tsx", message)

    def test_a_checked_file_removed_after_the_scan_stops_a_real_run_before_any_session(self):
        calls, message = self.run_with_change_after_scan(lambda project: (project / "assets/audio/voiceover.mp3").unlink())
        self.assertEqual(calls, [])
        self.assertIn("assets/audio/voiceover.mp3", message)

    def test_a_checked_file_replaced_by_a_folder_stops_a_real_run_before_any_session(self):
        def change(project):
            target = project / "assets/img/token-badge.png"
            target.unlink()
            target.mkdir()
        calls, message = self.run_with_change_after_scan(change)
        self.assertEqual(calls, [])
        self.assertIn("assets/img/token-badge.png", message)

    def test_the_archive_entries_are_regular_files_with_the_file_size_and_mode(self):
        module = load_module()
        self.clean_src()
        (self.project / "src/scenes/hook.tsx").write_text("abcdef", encoding="utf-8")
        (self.project / "src/scenes/hook.tsx").chmod(0o640)
        found, skipped = module.scan_project(self.project)
        archive = self.tmp / "a.tar.gz"
        with mock.patch("sys.stderr", new_callable=io.StringIO):
            module.make_archive(self.project, archive, found, skipped)
        with tarfile.open(archive) as bundle:
            member = bundle.getmember("project/src/scenes/hook.tsx")
            self.assertTrue(member.isreg())
            self.assertEqual((member.size, member.mode), (6, 0o640))
            self.assertEqual(bundle.getnames(), ["project/" + path.as_posix() for path in found])

    def pack_one(self, module, relative):
        found, skipped = [Path(relative)], []
        archive = self.tmp / "one.tar.gz"
        module.make_archive(self.project, archive, found, skipped)
        return archive

    def test_the_archive_holds_the_exact_bytes_of_a_file(self):
        module = load_module()
        data = b"\r\n\x1a\x00\xff"
        (self.project / "assets/audio/voiceover.mp3").write_bytes(data)
        archive = self.pack_one(module, "assets/audio/voiceover.mp3")
        with tarfile.open(archive) as bundle:
            self.assertEqual(bundle.extractfile("project/assets/audio/voiceover.mp3").read(), data)

    def test_a_file_that_grows_while_it_is_packed_raises_with_its_path(self):
        module = load_module()
        target = self.project / "assets/audio/voiceover.mp3"
        real_addfile = tarfile.TarFile.addfile

        def grow(bundle, info, fileobj=None):
            real_addfile(bundle, info, fileobj)
            with open(target, "ab") as handle:
                handle.write(b"more")

        with mock.patch.object(tarfile.TarFile, "addfile", grow):
            with self.assertRaises(RuntimeError) as raised:
                self.pack_one(module, "assets/audio/voiceover.mp3")
        self.assertIn("assets/audio/voiceover.mp3", str(raised.exception))

    def test_main_prints_an_archive_error_without_a_traceback_and_exits_1(self):
        module = load_module()
        error = RuntimeError("render-colab: cannot archive project/src/x.ts: boom")
        with mock.patch.object(module, "render_colab", side_effect=error), \
                mock.patch.object(sys, "argv", ["render-colab.py", str(self.project)]), \
                mock.patch("sys.stderr", new_callable=io.StringIO) as err:
            with self.assertRaises(SystemExit) as raised:
                module.main()
        self.assertEqual(raised.exception.code, 1)
        self.assertIn("cannot archive project/src/x.ts: boom", err.getvalue())
        self.assertNotIn("Traceback", err.getvalue())

    def test_a_dry_run_scans_once(self):
        module = load_module()
        scans = []
        real_scan = module.scan_project
        args = mock.Mock(local=False, seconds=None)
        with mock.patch.object(module, "scan_project", lambda project: scans.append(1) or real_scan(project)), \
                mock.patch("sys.stderr", new_callable=io.StringIO), mock.patch("sys.stdout", new_callable=io.StringIO):
            module.dry_run(args, self.project, self.tmp / "out.mp4", None, 30, 10)
        self.assertEqual(len(scans), 1)

    def test_the_src_stop_message_says_how_to_keep_the_data(self):
        plant(self.project, "src/auth.json")
        _, _, raised, _ = self.real_run(load_module())
        self.assertIn("media files into assets/", raised)
        self.assertIn("staticFile()", raised)
        self.assertIn("non-sensitive data to a .ts module", raised)
        self.assertIn("remove credentials from the project", raised)

    def test_real_run_archive_holds_only_the_allowlist_and_prints_skipped_paths(self):
        module = load_module()
        for relative in [r for r in SKIPPED if r.startswith("src/")] + ["src/link.tsx"]:
            (self.project / relative).unlink()   # a skipped src/ path stops a real run, so this run has none
        stub = self.tmp / "colab"
        stub.write_text('#!/bin/sh\nif [ "$1" = download ]; then for last; do :; done; echo mp4 > "$last"; fi\nexit 0\n')
        stub.chmod(0o755)
        archives = []
        real_run = module.run

        def spy(command, *, cwd=None):
            if len(command) > 1 and command[1] == "upload":
                archives.append(Path(command[4]).read_bytes())
                with tarfile.open(fileobj=io.BytesIO(archives[-1])) as bundle:
                    archives[-1] = [name.removeprefix("project/") for name in bundle.getnames()]
            return real_run(command, cwd=cwd)

        output = self.tmp / "out.mp4"
        with mock.patch.object(module, "colab_binary", return_value=str(stub)), mock.patch.object(module, "run", spy), \
                mock.patch("sys.stderr", new_callable=io.StringIO) as err, \
                mock.patch("sys.stdout", new_callable=io.StringIO):
            module.render_colab(self.project, output, None)
        self.assertEqual(len(archives), 1)
        self.assert_upload_clean(archives[0])
        self.assert_skips_reported(err.getvalue(), source=False)


@unittest.skipIf(os.name == "nt", "the fixture uses POSIX executables")
class ColabBinary(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.tmp = Path(tmp.name)
        self.home = self.tmp / "home"
        (self.home / ".local/bin").mkdir(parents=True)
        self.bin = self.tmp / "bin"
        self.bin.mkdir()

    def find(self, path):
        module = load_module()
        with mock.patch.dict(os.environ, {"HOME": str(self.home), "PATH": str(path)}):
            return module.colab_binary()

    def test_path_comes_first(self):
        stub = self.bin / "colab"
        stub.write_text("#!/bin/sh\n")
        stub.chmod(0o755)
        (self.home / ".local/bin/colab").write_text("#!/bin/sh\n")
        self.assertEqual(self.find(self.bin), str(stub))

    def test_falls_back_to_the_home_folder(self):
        expected = str(self.home / ".local/bin/colab")
        self.assertEqual(self.find(self.bin), expected)
        (self.home / ".local/bin/colab").write_text("#!/bin/sh\n")
        self.assertEqual(self.find(self.bin), expected)

    def test_no_personal_path_in_the_source(self):
        self.assertNotIn("/home/", SCRIPT.read_text(encoding="utf-8"))


if __name__ == "__main__":
    unittest.main()
