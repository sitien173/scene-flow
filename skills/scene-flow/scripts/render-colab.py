#!/usr/bin/env python3
"""Render a Remotion project locally or on a temporary Colab T4 session.

The Colab path uploads the project source and assets, runs npm ci, and renders the composition main
with the CPU WebGL backend swangle. Colab itself has not been tested with this backend.
"""

import argparse
import contextlib
import fnmatch
import json
import math
import os
from pathlib import Path
import re
import shlex
import shutil
import stat
import subprocess
import sys
import tarfile
import tempfile
import time


COMPOSITION = "main"
GL_BACKEND = "swangle"
NPX = "npx.cmd" if os.name == "nt" else "npx"   # the same choice as new-project.py
# The upload is an allowlist by location and file type. The root holds the files that the template ships and a render
# needs. src/ holds source and style files plus src/manifest.json. assets/ is the Remotion public dir, read through
# staticFile(), and public/ follows the same rule. Nothing else uploads.
ROOT_FILES = {"package.json", "package-lock.json", "tsconfig.json", "remotion.config.ts"}
UPLOAD_DIRS = {"src", "public", "assets"}
SOURCE_SUFFIXES = {".ts", ".tsx", ".js", ".mjs", ".cjs", ".jsx", ".css"}
SOURCE_FILES = {"manifest.json"}
RENDER_SUFFIXES = {
    ".mp3", ".wav", ".ogg", ".m4a", ".aac", ".flac", ".opus",                  # audio
    ".png", ".jpg", ".jpeg", ".gif", ".webp", ".avif", ".svg", ".bmp", ".ico",  # image
    ".mp4", ".webm", ".mov", ".mkv", ".m4v",                                   # video
    ".woff", ".woff2", ".ttf", ".otf", ".eot",                                 # font
    ".glb", ".gltf", ".bin",                                                   # model
}
RENDER_FILES = {"model.json"}
# Folders that a scan never enters, at any depth. A folder named .env or starting with .env is never entered either.
NEVER_ENTER = {".git", "node_modules", ".ssh", ".aws", ".gnupg"}
# Exact secret file names. A file with one of these names never uploads, wherever it is.
SECRET_PATTERNS = (".env", ".env.*", ".npmrc", ".netrc", ".pypirc", "*.pem", "*.key", "*.p12", "*.pfx", "*.jks",
                   "id_rsa*", "id_ed25519*", "id_ecdsa*")
URL_PREFIX = re.compile(r"^(https?:|data:|blob:)", re.IGNORECASE)


def is_secret_file(name):
    lower = name.lower()
    return any(fnmatch.fnmatchcase(lower, pattern) for pattern in SECRET_PATTERNS)


def is_blocked_dir(name):
    lower = name.lower()
    return lower in NEVER_ENTER or lower.startswith(".env")


def skip_reason(path):
    """Why a path stays out of the archive whatever its place, or None."""
    if path.is_symlink():
        return "symbolic link"
    if path.is_dir():
        return "folder never entered" if is_blocked_dir(path.name) else None
    if is_secret_file(path.name):
        return "secret name"
    return None if path.is_file() else "not a regular file"


def to_frames(seconds, fps):
    """The same rounding as toFrames() in src/lib/time.ts: Math.round(seconds * fps)."""
    return math.floor(seconds * fps + 0.5)


def read_manifest(project_dir):
    manifest = json.loads((project_dir / "src" / "manifest.json").read_text(encoding="utf-8"))
    fps, end = manifest.get("fps"), manifest.get("end")
    for name, value in (("fps", fps), ("end", end)):
        if isinstance(value, bool) or not isinstance(value, (int, float)) or not math.isfinite(value) or value <= 0:
            raise ValueError("src/manifest.json key %s must be a positive finite number" % name)
    return fps, end


def frame_range(seconds, fps, end):
    """The --frames value for --seconds, or None for the whole video. The range is inclusive."""
    if seconds is None:
        return None
    total = to_frames(end, fps)
    count = min(to_frames(seconds, fps), total)
    if count < 1:
        raise ValueError("--seconds is shorter than one frame")
    return "0-%d" % (count - 1)


def keeps(top, path):
    """Whether a regular file at this place and with this suffix is part of the upload. top is the upload folder."""
    suffix = path.suffix.lower()
    if top.name == "src":
        return suffix in SOURCE_SUFFIXES or (path.parent == top and path.name in SOURCE_FILES)
    return suffix in RENDER_SUFFIXES or path.name in RENDER_FILES


def scan_project(project):
    """The upload: (relative paths, skipped). The files follow the location rules above. A symbolic link is skipped,
    because it can point outside the project. skipped lists each (relative path, reason)."""
    found, skipped = [], []

    def skip(path):
        reason = skip_reason(path)
        if reason:
            skipped.append((path.relative_to(project), reason))
        return reason is not None

    for child in sorted(project.iterdir()):
        if skip(child):
            continue
        if child.is_file() and child.name in ROOT_FILES:
            found.append(child.relative_to(project))
        elif child.is_dir() and child.name in UPLOAD_DIRS:
            for root, dirs, names in os.walk(child):
                dirs[:] = sorted(d for d in dirs if not skip(Path(root) / d))
                for name in sorted(names):
                    path = Path(root) / name
                    if skip(path):
                        continue
                    if keeps(child, path):
                        found.append(path.relative_to(project))
                    else:
                        reason = "not a source file" if child.name == "src" else "not a render file"
                        skipped.append((path.relative_to(project), reason))
    return found, skipped


def manifest_media(project):
    """The upload paths of the media that src/manifest.json names: audio, the brand logo, and every other string in
    theme or look that ends in a media or model suffix. Remotion reads them through staticFile(), so each is under assets/."""
    manifest = json.loads((project / "src" / "manifest.json").read_text(encoding="utf-8"))
    names = [item.get("src") for item in manifest.get("audio") or [] if isinstance(item, dict)]
    brand = manifest.get("brand")
    names.append(brand.get("logo") if isinstance(brand, dict) else None)

    def strings(value):
        if isinstance(value, str):
            yield value
        elif isinstance(value, dict):
            for item in value.values():
                yield from strings(item)
        elif isinstance(value, list):
            for item in value:
                yield from strings(item)

    for key in ("theme", "look"):
        names.extend(text for text in strings(manifest.get(key)) if Path(text).suffix.lower() in RENDER_SUFFIXES)
    paths = []
    for name in names:
        if isinstance(name, str) and name and not URL_PREFIX.match(name):
            paths.append(name if name.startswith("assets/") else "assets/" + name.lstrip("/"))
    return sorted(set(paths))


def check_upload(project, found, skipped):
    """(blocked src/ paths, media present, media missing) for one scan result. Missing media is a referenced file that
    is not in the upload."""
    uploaded = {path.as_posix() for path in found}
    blocked = [relative for relative, _ in skipped if relative.parts[0] == "src"]
    media = manifest_media(project)
    return blocked, [m for m in media if m in uploaded], [m for m in media if m not in uploaded]


def report_skipped(skipped):
    for relative, reason in skipped:
        print("skipped: %s (%s)" % (relative.as_posix(), reason), file=sys.stderr, flush=True)


def add_regular_file(bundle, path, arcname):
    """Add one file from an open descriptor. O_NOFOLLOW refuses a symbolic link at the last path part, and fstat
    confirms a regular file, so a file that changed after the scan cannot enter the archive as anything else."""
    flags = os.O_RDONLY | getattr(os, "O_NOFOLLOW", 0) | getattr(os, "O_NONBLOCK", 0) | getattr(os, "O_BINARY", 0)
    try:
        descriptor = os.open(path, flags)
    except OSError as error:
        raise RuntimeError("render-colab: cannot archive %s: %s" % (arcname, error.strerror or error)) from error
    with contextlib.ExitStack() as cleanup:
        cleanup.callback(os.close, descriptor)
        status = os.fstat(descriptor)
        if not stat.S_ISREG(status.st_mode):
            raise RuntimeError("render-colab: cannot archive %s: it is not a regular file" % arcname)
        source = os.fdopen(os.dup(descriptor), "rb")
        cleanup.enter_context(source)
        info = tarfile.TarInfo(arcname)
        info.type = tarfile.REGTYPE
        info.size = status.st_size
        info.mode = stat.S_IMODE(status.st_mode)
        info.mtime = status.st_mtime
        try:
            bundle.addfile(info, source)
        except OSError as error:
            raise RuntimeError("render-colab: cannot archive %s: %s" % (arcname, error)) from error
        if os.fstat(descriptor).st_size != info.size:
            raise RuntimeError("render-colab: cannot archive %s: the file changed size while it was packed" % arcname)


def make_archive(project, archive, found, skipped):
    """Archive the files of one scan result, the same list that check_upload checked. Each entry is packed from an
    open file and checked again, so the archive holds exactly that list or the function raises RuntimeError."""
    report_skipped(skipped)
    expected = ["project/" + relative.as_posix() for relative in found]
    with tarfile.open(archive, "w:gz") as bundle:
        for relative, arcname in zip(found, expected):
            add_regular_file(bundle, project / relative, arcname)
    with tarfile.open(archive, "r:gz") as bundle:
        if bundle.getnames() != expected:
            raise RuntimeError("render-colab: the archive does not match the checked upload list")


def run(command, *, cwd=None):
    print("$ " + shlex.join(str(item) for item in command), flush=True)
    subprocess.run([str(item) for item in command], cwd=cwd, check=True)


def colab_binary():
    return shutil.which("colab") or str(Path.home() / ".local" / "bin" / "colab")


def render_command(output, frames, npx=NPX):
    command = [npx, "remotion", "render", COMPOSITION, str(output), "--gl=" + GL_BACKEND]
    if frames is not None:
        command.append("--frames=" + frames)
    return command


def remote_program(frames):
    frames_literal = "None" if frames is None else repr(frames)
    return '''import os
from pathlib import Path
import re
import shutil
import subprocess
import tarfile

ARCHIVE = "/content/scene-flow-project.tar.gz"
PROJECT = Path("/content/project")
OUTPUT = "/content/scene-flow-render.mp4"
FRAMES = __FRAMES__
INSTALL_NODE = ("apt-get update && apt-get install -y ca-certificates curl gnupg && "
                "curl -fsSL https://deb.nodesource.com/setup_22.x | bash - && apt-get install -y nodejs")
# The Chrome libraries that the Remotion documentation lists for Linux.
CHROME_LIBS = ("libnss3 libdbus-1-3 libatk1.0-0 libgbm-dev libxrandr2 libxkbcommon-dev libxfixes3 "
               "libxcomposite1 libxdamage1 libatk-bridge2.0-0 libpango-1.0-0 libcairo2 libcups2")

def command_ok(command):
    try:
        return subprocess.run(command, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL).returncode == 0
    except OSError:
        return False

def run(command, cwd=None):
    print("$ " + " ".join(command), flush=True)
    subprocess.run(command, check=True, cwd=cwd)

if not command_ok(["node", "--version"]) or not command_ok(["npm", "--version"]):
    run(["bash", "-lc", INSTALL_NODE])
node_version = subprocess.check_output(["node", "--version"], text=True).strip()
node_match = re.match(r"v?(\\d+)\\.(\\d+)", node_version)
if not node_match or (int(node_match.group(1)), int(node_match.group(2))) < (22, 18):
    run(["bash", "-lc", INSTALL_NODE])
if not command_ok(["ffmpeg", "-version"]):
    run(["bash", "-lc", "apt-get update && apt-get install -y ffmpeg"])
run(["bash", "-lc", "apt-get update && (apt-get install -y " + CHROME_LIBS + " libasound2t64 || "
     "apt-get install -y " + CHROME_LIBS + " libasound2)"])

if PROJECT.exists():
    shutil.rmtree(PROJECT)
with tarfile.open(ARCHIVE, "r:gz") as bundle:
    members = bundle.getmembers()
    for member in members:
        relative = Path(member.name)
        if relative.is_absolute() or ".." in relative.parts or not relative.parts or relative.parts[0] != "project":
            raise RuntimeError("unsafe project archive entry: " + member.name)
    bundle.extractall("/content", members=members)
if not (PROJECT / "src" / "manifest.json").is_file():
    raise RuntimeError("uploaded project has no src/manifest.json")

run(["npm", "ci"], cwd=PROJECT)
run(["npx", "remotion", "browser", "ensure"], cwd=PROJECT)
command = ["npx", "remotion", "render", "main", OUTPUT, "--gl=swangle"]
if FRAMES is not None:
    command.append("--frames=" + FRAMES)
if os.path.exists(OUTPUT):
    os.remove(OUTPUT)
run(command, cwd=PROJECT)
if not os.path.isfile(OUTPUT) or os.path.getsize(OUTPUT) == 0:
    raise RuntimeError("Remotion completed without producing an MP4")
print("REMOTE_RENDER=" + OUTPUT, flush=True)
'''.replace("FRAMES = __FRAMES__", "FRAMES = " + frames_literal)


def dry_run(args, project, output, frames, fps, end):
    print("DRY RUN: no Colab session or render command was started.")
    print("Mode: " + ("local" if args.local else "Colab T4"))
    print("Project: " + str(project))
    print("Duration: " + ("full project (%.3fs)" % end if frames is None
                          else "%.3fs (frames %s at %s fps)" % (args.seconds, frames, fps)))
    if args.local:
        print("Render command, run in the project: " + shlex.join(render_command(output, frames)))
        return
    name = "w3d-%d" % os.getpid()
    colab = colab_binary()
    print("Session command: " + shlex.join([colab, "new", "--session", name, "--gpu", "T4"]))
    files, skipped = scan_project(project)
    report_skipped(skipped)
    blocked, present, missing = check_upload(project, files, skipped)
    size = sum((project / f).stat().st_size for f in files)
    print("Upload: %d files, %d bytes, as tar.gz -> /content/scene-flow-project.tar.gz" % (len(files), size))
    for relative in files:
        print("  " + relative.as_posix())
    for path in present:
        print("Manifest media present: " + path)
    for path in missing:
        print("Manifest media missing: " + path)
    for path in blocked:
        print("Not uploaded, under src/: " + path.as_posix())
    if blocked or missing:
        print("A real run would stop here, before it starts a session.")
    print("Remote install: npm ci, then npx remotion browser ensure, in /content/project")
    print("Remote render: " + shlex.join(render_command("/content/scene-flow-render.mp4", frames, "npx")))
    print("Download: /content/scene-flow-render.mp4 -> " + str(output))
    print("Cleanup in finally: " + shlex.join([colab, "stop", "--session", name]))


def render_local(project, output, frames):
    output.parent.mkdir(parents=True, exist_ok=True)
    started = time.monotonic()
    try:
        run(render_command(output, frames), cwd=project)
        if not output.is_file() or output.stat().st_size == 0:
            raise RuntimeError("Remotion completed without producing an MP4")
    finally:
        print("Elapsed: %.1fs" % (time.monotonic() - started), flush=True)


def refuse_unusable_upload(project, found, skipped):
    """Stop before any session when the render would fail late: a skipped path under src/, or media that the manifest
    names and the upload lacks."""
    blocked, _, missing = check_upload(project, found, skipped)
    problems = []
    if blocked:
        problems.append("these src/ paths are not uploaded: " + ", ".join(path.as_posix() for path in blocked)
                        + ". Move media files into assets/ and load them with staticFile(), convert non-sensitive data to a .ts module,"
                        " or remove credentials from the project")
    if missing:
        problems.append("src/manifest.json names media that the upload lacks: " + ", ".join(missing))
    if problems:
        report_skipped(skipped)
        raise SystemExit("render-colab: not starting a session, because " + ". ".join(problems) + ". Then run again.")


def render_colab(project, output, frames):
    found, skipped = scan_project(project)
    refuse_unusable_upload(project, found, skipped)
    colab = colab_binary()
    if not Path(colab).is_file() and not shutil.which(colab):
        raise FileNotFoundError("Colab CLI not found: " + colab)
    session = "w3d-%d" % os.getpid()
    output.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix="scene-flow-colab-render-") as scratch_dir:
        scratch = Path(scratch_dir)
        archive = scratch / "scene-flow-project.tar.gz"
        make_archive(project, archive, found, skipped)
        remote = scratch / "remote-render.py"
        remote.write_text(remote_program(frames), encoding="utf-8")
        started = time.monotonic()
        session_attempted = False
        primary_error = None
        try:
            session_attempted = True
            run([colab, "new", "--session", session, "--gpu", "T4"])
            run([colab, "upload", "--session", session, str(archive), "/content/scene-flow-project.tar.gz"])
            run([colab, "exec", "--session", session, "--file", str(remote), "--timeout", "0"])
            run([colab, "download", "--session", session, "/content/scene-flow-render.mp4", str(output)])
            if not output.is_file() or output.stat().st_size == 0:
                raise RuntimeError("Colab download completed without producing an MP4")
        except BaseException as error:
            primary_error = error
            raise
        finally:
            if session_attempted:
                try:
                    stop = subprocess.run([colab, "stop", "--session", session], check=False)
                    if stop.returncode:
                        message = "Colab session cleanup failed for " + session
                        if primary_error is None:
                            raise subprocess.CalledProcessError(stop.returncode, [colab, "stop", "--session", session])
                        print("WARNING: " + message, file=sys.stderr, flush=True)
                except BaseException as cleanup_error:
                    if primary_error is None:
                        raise
                    print("WARNING: Colab cleanup failed: " + str(cleanup_error), file=sys.stderr, flush=True)
                finally:
                    print("Elapsed: %.1fs" % (time.monotonic() - started), flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("project", type=Path, help="built Remotion project directory")
    parser.add_argument("--seconds", type=float, help="limit the render to this many seconds")
    parser.add_argument("-o", "--output", type=Path, help="MP4 output path")
    parser.add_argument("--local", action="store_true", help="render on this machine with the CPU WebGL backend")
    parser.add_argument("--dry-run", action="store_true", help="print the plan without rendering or starting a session")
    args = parser.parse_args()
    project = args.project.expanduser().resolve()
    if not project.is_dir():
        parser.error("project directory not found: " + str(project))
    if not (project / "src" / "manifest.json").is_file():
        parser.error("project src/manifest.json not found; run bash scripts/make.sh first: " + str(project))
    if not (project / "package.json").is_file():
        parser.error("project package.json not found: " + str(project))
    if not args.local and not (project / "package-lock.json").is_file():
        parser.error("project package-lock.json not found; run npm install in the project, because the Colab run uses npm ci")
    if args.seconds is not None and (not math.isfinite(args.seconds) or args.seconds <= 0):
        parser.error("--seconds must be a positive finite number")
    output = (args.output.expanduser().resolve() if args.output else project.parent / (project.name + ".mp4"))
    try:
        fps, end = read_manifest(project)
        frames = frame_range(args.seconds, fps, end)
    except (OSError, ValueError) as error:
        parser.error(str(error))
    if args.dry_run:
        dry_run(args, project, output, frames, fps, end)
        return
    if args.local:
        render_local(project, output, frames)
    else:
        try:
            render_colab(project, output, frames)
        except RuntimeError as error:
            print(error, file=sys.stderr)
            sys.exit(1)


if __name__ == "__main__":
    main()
