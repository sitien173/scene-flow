#!/usr/bin/env bash
# Build a fixed sample project from the template, for theme regression checks.
# usage: bash tests/theme-fixture.sh <out-dir> [new-project.py options, e.g. --theme neon3d --format 16x9]
# Prints the sha256 of the built src/manifest.json on the last line. The project is <out-dir>/demo.
set -euo pipefail
SKILL="$(cd "$(dirname "$0")/../skills/scene-flow" && pwd)"
OUT="$1"; shift
ARGS=("$@")
THEME=neon3d
for ((i = 0; i < ${#ARGS[@]}; i++)); do
  if [[ "${ARGS[$i]}" == "--theme" ]]; then
    THEME="${ARGS[$((i + 1))]:-neon3d}"
    break
  elif [[ "${ARGS[$i]}" == --theme=* ]]; then
    THEME="${ARGS[$i]#--theme=}"
  fi
done
[[ " ${ARGS[*]-} " == *" --theme"* ]] || ARGS+=(--theme neon3d)
rm -rf "$OUT/demo"; mkdir -p "$OUT"
python3 "$SKILL/scripts/new-project.py" "$OUT/demo" --name "Demo" "${ARGS[@]}" >/dev/null
cd "$OUT/demo"
VOICE_SECONDS=81.00
if [[ "$THEME" == "cleanui" ]]; then VOICE_SECONDS=36.50; fi  # the cleanui sample SCRIPT.md has 89 words, the last ends at 35.8 s
if [[ "$THEME" == "toon3d" ]]; then VOICE_SECONDS=42.80; fi  # the toon3d sample SCRIPT.md has 105 words, the last ends at 42.2 s
# PCM WAV content keeps the probed duration exact on every ffmpeg version; MP3 padding is not.
ffmpeg -v error -y -f lavfi -i anullsrc=r=44100:cl=mono -t "$VOICE_SECONDS" -c:a pcm_s16le -f wav assets/audio/voiceover.mp3
python3 - <<'PY'
import json
out = []
time = 0.3
sentence = 0
for line in open("SCRIPT.md", encoding="utf-8"):
    if not line.strip() or line.strip().startswith(("#", "-", ">", "|")):  # the headings, keyword lists and notes scriptmd.py skips
        continue
    sentence += 1
    for word in line.split():
        out.append({"i": sentence, "syl": word, "s": round(time, 2), "e": round(time + 0.3, 2)})
        time += 0.4
json.dump(out, open("syl-times.json", "w", encoding="utf-8"), ensure_ascii=False)
PY
bash scripts/make.sh >/dev/null
for legacy in parts index.html .skills-dir; do
  [[ ! -e "$legacy" ]] || { echo "theme-fixture: the project must not contain $legacy" >&2; exit 1; }
done
[[ -f src/manifest.json ]] || { echo "theme-fixture: make.sh wrote no src/manifest.json" >&2; exit 1; }
sha256sum src/manifest.json | cut -d' ' -f1
