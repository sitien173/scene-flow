# Start a new Remotion video project from the skill: the template (src/, package.json, remotion.config.ts,
# SCRIPT.md), the pipeline scripts, and the house assets (sound effects, music bed,
# fonts, brand marks) — everything the series uses, in the places the scripts expect.
#
# usage:
#   python "<skill>/scripts/new-project.py" <project-folder> [--name "Video title"] [--voice "<recording>"] --theme neon3d|toon3d|cleanui [--format 9x16|16x9]
#
# --format picks the frame: 9x16 (1080x1920, the default) or 16x9 (1920x1080). A 16x9 project also takes the files in
# template/themes/<theme>/16x9/, which replace the theme's files of the same name.
#
# Then, from inside the project folder, follow SKILL.md (voice first): put the script in SCRIPT.md,
# one sentence per line, and run the alignment chain. Nothing here overwrites an existing file unless
# --force is given.
import argparse
import datetime
import io
import json
import os
import re
import shutil
import subprocess
import sys
import unicodedata
from pathlib import Path

SKILL = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

# the pipeline that every project carries in scripts/
PIPELINE = [
    "colab.py", "prep-voice.py", "tts.py", "asr.py", "plan-beats.py", "align-asr.py",
    "karaoke.py", "add-sfx.py", "build.py", "manifest.py", "look.py", "make.sh", "make-media.py", "cdp.mjs",
    "audit-sync.py", "synth-sfx.py", "check.mjs", "snapshot.mjs",
    "postiz.py", "sfx-gain.py", "settings.py", "scriptmd.py", "lint.py", "gen-media.py", "stock.py",
]
# (skill source, project destination)
ASSETS = [("assets/fonts", "assets/fonts")]
# the theme's data files live at the project root, read by build.py; the theme's vignettes/ folder holds library models
ROOT_FILES = {
    "neon3d": ("vignettes.json", "SCRIPT.md", "look.json"),
    "toon3d": ("vignettes.json", "SCRIPT.md", "look.json"),
    "cleanui": ("cues.json", "SCRIPT.md", "look.json"),
}


def slug(s):
    s = unicodedata.normalize("NFD", s.replace("đ", "d").replace("Đ", "D"))
    s = "".join(c for c in s if unicodedata.category(c) != "Mn").lower()
    return re.sub(r"[^a-z0-9]+", "-", s).strip("-") or "video"


def put(src, dst, force):
    if os.path.isdir(src):
        for name in os.listdir(src):
            if name in ("__pycache__",) or name.endswith(".pyc"):
                continue
            put(os.path.join(src, name), os.path.join(dst, name), force)
        return
    if os.path.exists(dst) and not force:
        return
    os.makedirs(os.path.dirname(dst) or ".", exist_ok=True)
    shutil.copy2(src, dst)


ap = argparse.ArgumentParser()
ap.add_argument("dest")
ap.add_argument("--name", default=None)
ap.add_argument("--voice", default=None)
ap.add_argument("--theme", choices=["neon3d", "toon3d", "cleanui"], required=True)
ap.add_argument("--format", choices=["9x16", "16x9"], default="9x16")
ap.add_argument("--force", action="store_true")
ap.add_argument("--engine", help=argparse.SUPPRESS)   # retired: channel wrappers written before the cutover still pass it
a = ap.parse_args()
if a.engine is not None:
    if a.engine != "remotion":
        ap.error("--engine is retired and takes only the old value remotion, not %r; remove the option" % a.engine)
    print("warning: --engine remotion is deprecated and does nothing; remove it from your new-video script", file=sys.stderr)

TEMPLATE = os.path.join(SKILL, "template")
TEMPLATE_ENTRIES = ("package.json", "remotion.config.ts", "tsconfig.json")
THEME_DIR = os.path.join(TEMPLATE, "themes", a.theme)
# theme file name -> source; a 16x9 project takes the files in the theme's 16x9/ folder over the same names
SOURCES = {e: os.path.join(THEME_DIR, e) for e in os.listdir(THEME_DIR) if e not in {"16x9", "src"}}
theme_src = [Path(THEME_DIR, "src")]
if a.format != "9x16":
    FORMAT_DIR = os.path.join(THEME_DIR, a.format)
    if not os.path.isdir(FORMAT_DIR):
        sys.exit("theme %s has no %s layout yet; use --format 9x16 or another theme" % (a.theme, a.format))
    SOURCES.update({e: os.path.join(FORMAT_DIR, e) for e in os.listdir(FORMAT_DIR) if e != "src"})
    theme_src.append(Path(FORMAT_DIR, "src"))

dest = os.path.abspath(a.dest)
legacy = [n for n in ("parts", "hyperframes.json", "index.html") if os.path.exists(os.path.join(dest, n))]
if legacy and not a.force:
    sys.exit("%s is a legacy project (it holds %s). Its old package.json and scripts would stay, "
             "so scaffold into a fresh folder instead and copy your script, voice, and media there."
             % (dest, ", ".join(legacy)))
os.makedirs(dest, exist_ok=True)
pid = slug(os.path.basename(dest))
name = a.name or os.path.basename(dest)
meta = os.path.join(dest, "meta.json")
if os.path.exists(meta) and not a.force:
    old = json.load(io.open(meta, encoding="utf-8"))
    if old.get("id") != "my-video" and old.get("format", "9x16") != a.format:
        sys.exit("%s is a %s project; a new format needs a new folder" % (dest, old.get("format", "9x16")))

for entry in os.listdir(TEMPLATE):
    if entry in ("themes", "src") or entry in TEMPLATE_ENTRIES:
        continue
    put(os.path.join(TEMPLATE, entry), os.path.join(dest, entry), a.force)
for entry in TEMPLATE_ENTRIES:
    put(os.path.join(TEMPLATE, entry), os.path.join(dest, entry), a.force)
# Resolve overrides before copying so an existing project still honors --force.
remotion_sources = {}
for source in [Path(TEMPLATE, "src"), *theme_src]:
    remotion_sources.update({file.relative_to(source): file for file in source.rglob("*") if file.is_file()})
for relative, file in remotion_sources.items():
    put(file, Path(dest, "src", relative), a.force)
for entry, src in sorted(SOURCES.items()):
    if entry not in ROOT_FILES[a.theme]:
        continue
    target = os.path.join(dest, entry)
    # the theme's sample script replaces the shared one, never an author's script
    fresh = entry == "SCRIPT.md" and io.open(target, encoding="utf-8").read() == \
        io.open(os.path.join(SKILL, "template", "SCRIPT.md"), encoding="utf-8").read()
    put(src, target, a.force or fresh)
for f in PIPELINE:
    put(os.path.join(SKILL, "scripts", f), os.path.join(dest, "scripts", f), a.force)
for src, dst in ASSETS:
    put(os.path.join(SKILL, src), os.path.join(dest, dst), a.force)
for d in ("assets/audio", "assets/logos", "assets/video/src", "assets/img", "research/shots", "snapshots"):
    os.makedirs(os.path.join(dest, d), exist_ok=True)

if a.force or not os.path.exists(meta) or json.load(io.open(meta, encoding="utf-8")).get("id") == "my-video":
    json.dump({"id": pid, "name": name, "createdAt": datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%S.000Z"), "theme": a.theme, "format": a.format},
              io.open(meta, "w", encoding="utf-8"), ensure_ascii=False, indent=2)
pkg = os.path.join(dest, "package.json")
p = json.load(io.open(pkg, encoding="utf-8"))
if p.get("name") in (None, "my-video"):
    p["name"] = pid
    json.dump(p, io.open(pkg, "w", encoding="utf-8"), indent=2)
    io.open(pkg, "a", encoding="utf-8").write("\n")

print("project: %s  (id %s, %s)" % (dest, pid, a.format))
if a.voice:
    subprocess.run([sys.executable, os.path.join("scripts", "prep-voice.py"), os.path.abspath(a.voice)], cwd=dest, check=True)
npm = "npm.cmd" if os.name == "nt" else "npm"
npx = "npx.cmd" if os.name == "nt" else "npx"
subprocess.run([npm, "install"], cwd=dest, check=True)
if os.environ.get("SF_SKIP_REMOTION_SKILLS") != "1":
    try:
        subprocess.run([npx, "remotion", "skills", "add"], cwd=dest, check=True)
    except (OSError, subprocess.CalledProcessError):
        print("Warning: Remotion skills installation failed. Retry from the project folder: npx remotion skills add",
              file=sys.stderr)
print("Next: prepare the voice and timing inputs, run bash scripts/make.sh, then run npm run dev.")
