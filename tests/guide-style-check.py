#!/usr/bin/env python3
"""Fail when a theme guide states a pixel value or a fixed coordinate outside its Contracts section.

Theme guides teach the look, the motion grammar, and the composition. Exact numbers live in code:
theme.css, the kit, build.py. The values that code or a check enforces are listed once, in the
guide's "## Contracts" section. Usage: guide-style-check.py [guide.md ...]
"""
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
GUIDES = sorted((ROOT / "skills/scene-flow/references/themes").glob("*.md"))
# 12 px, 12.5px; x 160, y = 400, left: 150 (a frame size such as 1080 x 1920 is not a coordinate)
NUMBER = re.compile(r"\b\d+(?:\.\d+)?\s?px\b|(?<!\d )\b(?:[xy]|left|top|right|bottom) ?[=:]? ?-?\d{2,4}\b")

bad = 0
for path in [pathlib.Path(p).resolve() for p in sys.argv[1:]] or GUIDES:
    allowed = False
    for n, line in enumerate(path.read_text(encoding="utf-8").splitlines(), 1):
        if line.startswith("## "):
            allowed = "Contracts" in line
        if not allowed and NUMBER.search(line):
            bad += 1
            print("BAD %s:%d: %s" % (path.relative_to(ROOT), n, line.strip()[:120]))
if bad:
    print("%d hard-coded values outside a '## Contracts' section; describe the look instead, or list an enforced value under Contracts" % bad)
    sys.exit(1)
print("OK  theme guides state exact values only under Contracts")
