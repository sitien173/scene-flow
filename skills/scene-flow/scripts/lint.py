#!/usr/bin/env python3
"""Static checks on a built project, run from the project root after build.py.

Checks the TS and TSX scenes and vignettes against the generated version 1 manifest (src/manifest.json),
and warns on ledger.json SFX collisions (pop/laser within 0.5s of swoosh, or pop < 3.0s apart).
Safe zones, overlap, overflow and rendered text size are checked by `npm run check`.
"""
import io
import json
import os
import re
import sys
from pathlib import Path

MIN_FONT = 40
MANIFEST = Path("src/manifest.json")
TSX_DIRS = (Path("src/scenes"), Path("src/vignettes"))
TOKENS = re.compile(
    r"""//[^\n]*|/\*[\s\S]*?\*/|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|\x60(?:\\.|[^\x60\\])*\x60"""
    r"""|[a-zA-Z_$][\w$]*|(?:\d+(?:\.\d*)?|\.\d+)|\?\.|\S"""
)
EASE = re.compile(r"(?:bounce|elastic)(?:\.(?:inOut|in|out))?(?=\(|$)")
HEX_COLOR = re.compile(r"#[0-9a-fA-F]{3,4}(?!\w)|#[0-9a-fA-F]{6}(?!\w)|#[0-9a-fA-F]{8}(?!\w)")
FONT_SIZE = re.compile(r"(\d+(?:\.\d*)?|\.\d+)(?:px)?")
TWEEN_METHODS = {"to", "from", "fromTo", "set"}
TWEEN_CALLBACKS = {"onComplete", "onUpdate", "onStart"}
errors, warnings = [], []


def unquote(token):
    if token.startswith(('"', "'", "`")):
        return token[1:-1]
    return token


def lint_tsx(path, cues, scene):
    source = path.read_text(encoding="utf-8")
    matches = [m for m in TOKENS.finditer(source) if not m.group().startswith(("//", "/*"))]
    tokens = ["", "", ""] + [m.group() for m in matches] + ["", "", ""]
    # Track direct object arguments of tween calls, not similarly named JSX
    # props or unrelated objects. Timeline receivers can have any name.
    scopes = []
    for i, match in enumerate(matches, 3):
        token = tokens[i]
        previous, following = tokens[i - 1], tokens[i + 1]
        key = unquote(token)
        location = "%s:%d" % (path.as_posix(), source.count("\n", 0, match.start()) + 1)
        if token == "(":
            tween = previous in TWEEN_METHODS and tokens[i - 2] in (".", "?.") and tokens[i - 3] != "Array"
            scopes.append("tween" if tween else "(")
        elif token == "{":
            vars_arg = scopes and scopes[-1] == "tween" and previous in ("(", ",")
            scopes.append("vars" if vars_arg else "{")
        elif token == "[":
            scopes.append("[")
        elif token in (")", "}", "]") and scopes:
            scopes.pop()

        if key in TWEEN_CALLBACKS and scopes and scopes[-1] == "vars":
            before_key = tokens[i - 2] if previous == "async" else previous
            if before_key in ("{", ",") and following in (":", "(", ",", "}"):
                errors.append(f"{location} GSAP callback {key} is not allowed in a tween")
        if key == "ease" and following in (":", "="):
            ease = EASE.match(unquote(tokens[i + 2]))
            if ease:
                errors.append(f"{location} banned ease {ease[0]} (motion-doctrine)")
        if token in ("Math", "Date") and following in (".", "?."):
            if (token, tokens[i + 2]) in {("Math", "random"), ("Date", "now")}:
                errors.append(f"{location} {token}.{tokens[i + 2]} is not deterministic")
        if token == "fetch" and following == "(":
            errors.append(f"{location} fetch( is not allowed during render")
        if token == "useCue" and following == "(" and tokens[i + 3] in (")", ","):
            cue = unquote(tokens[i + 2])
            if cue != tokens[i + 2] and "${" not in cue and cue not in cues:
                errors.append(f"{location} cue {cue} is not in src/manifest.json")

        if not scene:
            continue
        if key != token:
            for color in HEX_COLOR.finditer(key):
                warnings.append(f"{location} raw color {color[0]}; use a theme variable")
        if key == "fontSize" and following in (":", "="):
            value = tokens[i + 3] if tokens[i + 2] == "{" else tokens[i + 2]
            size = FONT_SIZE.fullmatch(unquote(value))
            if size and float(size[1]) < MIN_FONT:
                warnings.append(f"{location} font-size {size[1]}px is under {MIN_FONT}px")


def lint_remotion():
    try:
        manifest = json.loads(MANIFEST.read_text(encoding="utf-8"))
    except (OSError, ValueError) as error:
        errors.append(f"{MANIFEST.as_posix()}: {error}")
        return
    version = manifest.get("version") if isinstance(manifest, dict) else None
    if type(version) is not int or version != 1:
        errors.append(f"{MANIFEST.as_posix()} version {version}; expected 1. Run make.sh again.")
        return
    for folder in TSX_DIRS:
        for file in sorted(f for f in folder.rglob("*") if f.suffix in (".ts", ".tsx")):
            lint_tsx(file, manifest.get("t", {}), scene=folder == TSX_DIRS[0])


lint_remotion()

if os.path.exists("ledger.json"):
    ledger = json.load(io.open("ledger.json", encoding="utf-8"))
    swooshes = [float(r["cut"]) for r in ledger.get("seams", []) if r.get("swoosh", True)]
    pops = []
    for c in ledger.get("cues", []):
        t, snd = float(c["t"]), c.get("sound", "")
        if snd in ("pop", "laser") and any(abs(t - sw) < 0.5 for sw in swooshes):
            warnings.append("sfx %s at %.2fs is within 0.5s of a swoosh" % (snd, t))
        if snd == "pop":
            if pops and t - pops[-1] < 3.0:
                warnings.append("sfx pop at %.2fs is %.2fs after previous pop (< 3.0s)" % (t, t - pops[-1]))
            pops.append(t)

for kind in ("raw color", "font-size", "sfx ", "empty <svg>"):
    hits = [w for w in warnings if w.startswith(kind) or (" " + kind) in w]
    for w in hits[:5]:
        print("  lint warning: " + w)
    if len(hits) > 5:
        print("  lint warning: ... %d more %swarnings" % (len(hits) - 5, kind))
for e in errors:
    print("  lint error: " + e)
print("  lint: %d error(s), %d warning(s)" % (len(errors), len(warnings)))
sys.exit(1 if errors else 0)
