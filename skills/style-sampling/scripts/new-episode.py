#!/usr/bin/env python3
"""Create an episode: new-episode.py DEST --template SLUG/SERIES [--format 9x16|16x9]."""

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

STYLE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SKILL = os.path.join(os.path.dirname(STYLE), "scene-flow")
TEMPLATES = os.path.join(STYLE, "templates")

# the pipeline that every project carries in scripts/
PIPELINE = [
    "colab.py", "prep-voice.py", "tts.py", "asr.py", "plan-beats.py", "align-asr.py",
    "karaoke.py", "add-sfx.py", "build.py", "look.py", "make.sh", "make-media.py", "cdp.mjs", "edit_helpers.py",
    "audit-sync.py", "synth-sfx.py",
    "postiz.py", "sfx-gain.py", "settings.py", "scriptmd.py", "lint.py", "gen-media.py", "stock.py",
]
# (skill source, project destination)
ASSETS = [
    ("assets/fonts", "assets/fonts"),
    ("assets/vendor/gsap", "assets/vendor/gsap"),
]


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
bundled = sorted("%s/%s" % (t, s) for t in os.listdir(TEMPLATES)
                 if os.path.isdir(os.path.join(TEMPLATES, t, "series"))
                 for s in os.listdir(os.path.join(TEMPLATES, t, "series"))
                 if os.path.isfile(os.path.join(TEMPLATES, t, "series", s, "kit", "kit.json")))
ap.add_argument("--template", choices=bundled, required=True)
ap.add_argument("--format", choices=["9x16", "16x9"], default="9x16")
ap.add_argument("--force", action="store_true")
a = ap.parse_args()

template, series = a.template.split("/")
KIT = os.path.join(TEMPLATES, template, "series", series, "kit")
kit = json.load(io.open(os.path.join(KIT, "kit.json"), encoding="utf-8"))
for current, dirs, files in os.walk(os.path.join(KIT, "parts")):
    for filename in files:
        rel = os.path.relpath(os.path.join(current, filename), os.path.join(KIT, "parts"))
        if os.path.exists(os.path.join(SKILL, "template", "parts", rel)):
            sys.exit("kit part collides with shared template part: %s" % rel)
if a.format != "9x16" and not os.path.isdir(os.path.join(KIT, a.format)):
    sys.exit("template %s has no %s layout yet; use --format 9x16 or another template" % (a.template, a.format))

dest = os.path.abspath(a.dest)
os.makedirs(dest, exist_ok=True)
pid = slug(os.path.basename(dest))
name = a.name or os.path.basename(dest)
meta = os.path.join(dest, "meta.json")
if os.path.exists(meta) and not a.force:
    old = json.load(io.open(meta, encoding="utf-8"))
    if old.get("id") != "my-video" and old.get("format", "9x16") != a.format:
        sys.exit("%s is a %s project; a new format needs a new folder" % (dest, old.get("format", "9x16")))

for entry in os.listdir(os.path.join(SKILL, "template")):
    if entry != "SCRIPT.md" or not os.path.exists(os.path.join(dest, entry)):
        put(os.path.join(SKILL, "template", entry), os.path.join(dest, entry), a.force)
# A starter script replaces the shared script, but never an author's script.
script = os.path.join(dest, "SCRIPT.md")
fresh = os.path.exists(script) and io.open(script, encoding="utf-8").read() == io.open(os.path.join(SKILL, "template", "SCRIPT.md"), encoding="utf-8").read()
for entry in os.listdir(KIT):
    if entry in ("kit.json", "README.md", "16x9"):
        continue
    put(os.path.join(KIT, entry), os.path.join(dest, entry), fresh if entry == "SCRIPT.md" else a.force)
if a.format == "16x9":
    # The overlay replaces starter kit files but does not overwrite author files.
    # Apply it after the base kit on fresh projects, or with force on existing projects.
    for current, dirs, files in os.walk(os.path.join(KIT, "16x9")):
        for filename in files:
            src = os.path.join(current, filename)
            rel = os.path.relpath(src, os.path.join(KIT, "16x9"))
            target = os.path.join(dest, rel)
            base = os.path.join(KIT, rel)
            unchanged = os.path.isfile(base) and os.path.isfile(target) and open(base, "rb").read() == open(target, "rb").read()
            put(src, target, a.force or unchanged)
for f in PIPELINE:
    put(os.path.join(SKILL, "scripts", f), os.path.join(dest, "scripts", f), a.force)
for src, dst in ASSETS + ([("assets/vendor/three", "assets/vendor/three")] if kit["three"] else []):
    put(os.path.join(SKILL, src), os.path.join(dest, dst), a.force)
for d in ("assets/audio", "assets/logos", "assets/video/src", "assets/img", "research/shots", "snapshots"):
    os.makedirs(os.path.join(dest, d), exist_ok=True)
pointer = os.path.join(dest, ".skills-dir")
io.open(pointer, "w", encoding="utf-8", newline="\n").write(os.path.dirname(SKILL) + "\n")

if a.force or not os.path.exists(meta) or json.load(io.open(meta, encoding="utf-8")).get("id") == "my-video":
    json.dump({"id": pid, "name": name, "createdAt": datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%S.000Z"), "template": template, "series": series, "format": a.format, "scene_format": kit["scene_format"], **({"vignette_kit": kit["vignette_kit"]} if "vignette_kit" in kit else {})},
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
print('''
next (from the project folder):
  1. SCRIPT.md        the script, one sentence per line, exactly as spoken
  2. python scripts/prep-voice.py "<recording>"        (skip if you passed --voice)
  3. python scripts/asr.py small
     python scripts/plan-beats.py                     (edit SCENES first)
     python scripts/align-asr.py                      (syllable times, cut points in silence)
  4. author parts/ at the times in syl-times.json, set SC in scripts/build.py
  5. bash scripts/make.sh  ->  npm run check  ->  npx hyperframes snapshot ...
  6. npx hyperframes preview --background   — hand over the link; render only when asked
''')
