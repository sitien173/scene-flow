#!/usr/bin/env bash
# First-build pipeline: timing manifest (src/manifest.json), captions, sound, then lint.
set -euo pipefail
cd "$(dirname "$0")/.."
export PYTHONIOENCODING=utf-8

python scripts/build.py
python scripts/karaoke.py
python scripts/add-sfx.py
python scripts/lint.py
