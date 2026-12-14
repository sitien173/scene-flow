#!/usr/bin/env bash
# Build a fixed sample project from the template, for theme regression checks.
# usage: bash tests/template-fixture.sh <out-dir> [new-episode.py options, e.g. --template everyday-science/how-things-work]
# Prints the sha256 of the built index.html. The project is <out-dir>/demo.
set -euo pipefail
SKILL="$(cd "$(dirname "$0")/../skills/style-sampling" && pwd)"
OUT="$1"; shift
ARGS=("$@")
TEMPLATE=everyday-science/how-things-work
for ((i = 0; i < ${#ARGS[@]}; i++)); do
  if [[ "${ARGS[$i]}" == "--template" ]]; then
    TEMPLATE="${ARGS[$((i + 1))]:-everyday-science/how-things-work}"
    break
  elif [[ "${ARGS[$i]}" == --template=* ]]; then
    TEMPLATE="${ARGS[$i]#--template=}"
  fi
done
[[ " ${ARGS[*]-} " == *" --template"* ]] || ARGS+=(--template everyday-science/how-things-work)
rm -rf "$OUT/demo"; mkdir -p "$OUT"
python3 "$SKILL/scripts/new-episode.py" "$OUT/demo" --name "Demo" "${ARGS[@]}" >/dev/null
cd "$OUT/demo"
VOICE_SECONDS=42.80
if [[ "$TEMPLATE" == "ai-workflow-explainers/tool-workflows" ]]; then VOICE_SECONDS=36.50; fi  # the AI Workflow Explainers sample SCRIPT.md has 89 words, the last ends at 35.8 s
if [[ "$TEMPLATE" == "tech-explainers/neon-vignettes" ]]; then VOICE_SECONDS=72.10; fi  # 178 words; the last ends at 71.4 s
if [[ "$TEMPLATE" == "paper-explainers/research-papers" ]]; then VOICE_SECONDS=29.20; fi  # 71 words; the last ends at 28.6 s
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
sha256sum index.html | cut -d' ' -f1
