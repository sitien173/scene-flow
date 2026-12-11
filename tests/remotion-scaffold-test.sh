#!/usr/bin/env bash
# Exercise the development scaffold with real cleanui fixture timing and Chromium.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
WORK="$(mktemp -d "${TMPDIR:-/tmp}/sf-remotion-test.XXXXXX")"
trap 'rm -rf "$WORK"' EXIT

# new-project.py: the retired --engine option and a legacy destination.
NEW="$ROOT/skills/scene-flow/scripts/new-project.py"
if python3 "$NEW" "$WORK/engine-bad" --theme cleanui --engine legacy >"$WORK/engine-bad.out" 2>"$WORK/engine-bad.err"; then
  echo "Expected --engine legacy to fail" >&2
  exit 1
fi
grep -Fq -- '--engine' "$WORK/engine-bad.err" && grep -Fq 'remotion' "$WORK/engine-bad.err" || { cat "$WORK/engine-bad.err" >&2; exit 1; }
test ! -e "$WORK/engine-bad"
SF_SKIP_REMOTION_SKILLS=1 python3 "$NEW" "$WORK/engine-old" --theme cleanui --engine remotion >/dev/null 2>"$WORK/engine-old.err"
test "$(grep -c 'deprecated' "$WORK/engine-old.err")" = 1
test -f "$WORK/engine-old/src/manifest.json" -o -f "$WORK/engine-old/package.json"
for legacy in parts hyperframes.json index.html; do
  mkdir -p "$WORK/legacy-$legacy"
  if [[ "$legacy" == parts ]]; then mkdir "$WORK/legacy-$legacy/parts"; else : >"$WORK/legacy-$legacy/$legacy"; fi
  if python3 "$NEW" "$WORK/legacy-$legacy" --theme cleanui >/dev/null 2>"$WORK/legacy.err"; then
    echo "Expected a legacy destination with $legacy to fail" >&2
    exit 1
  fi
  grep -Fq 'fresh folder' "$WORK/legacy.err" || { cat "$WORK/legacy.err" >&2; exit 1; }
  test "$(ls -A "$WORK/legacy-$legacy" | wc -l)" = 1
done
echo "new-project: --engine and legacy destination checks passed"

# theme-fixture.sh prepares voice and syllable inputs and runs build.py through make.sh.
SF_SKIP_REMOTION_SKILLS=1 bash "$ROOT/tests/theme-fixture.sh" "$WORK" --theme cleanui
cd "$WORK/demo"

cat >src/scenes/index.ts <<'TS'
import {TestScene} from './TestScene';

export const SCENES: Record<string, typeof TestScene> = {hook: TestScene, ec: TestScene};
TS
cat >src/scenes/TestScene.tsx <<'TSX'
import {AbsoluteFill} from 'remotion';
import {useCue} from '../lib/cue';

export function TestScene() {
  const cue = useCue('hook-claude').toFixed(1);
  // The same recorded cue is 0.3s into hook and 35.8s before ec.
  const colors: Record<string, string> = {'0.3': '#143250', '-35.8': '#326414'};
  const backgroundColor = colors[cue] ?? '#000';
  return <AbsoluteFill style={{backgroundColor}} />;
}
TSX

npx tsc --noEmit
echo "TypeScript: passed"
last="$(node --input-type=module -e '
  import {readFileSync} from "node:fs";
  import {toFrames} from "./src/lib/time.ts";
  const {end, fps} = JSON.parse(readFileSync("src/manifest.json", "utf8"));
  console.log(toFrames(end, fps) - 1);
')"
npx remotion still main "$WORK/first.png" --frame=0 --gl=swangle
npx remotion still main "$WORK/last.png" --frame="$last" --gl=swangle

python3 - "$WORK" <<'PY'
from pathlib import Path
import subprocess
import sys

for name, expected in (("first.png", (20, 50, 80)), ("last.png", (50, 100, 20))):
    image = Path(sys.argv[1]) / name
    pixel = subprocess.check_output([
        "ffmpeg", "-v", "error", "-i", str(image), "-vf", "crop=2:2:0:0,format=rgb24",
        "-frames:v", "1", "-threads", "1", "-f", "rawvideo", "pipe:1",
    ])
    assert tuple(pixel[:3]) == expected, f"{name}: expected pixel {expected}, got {tuple(pixel[:3])}"
print("Frame pixels: 2 passed")
PY

sed "s/hook-claude/missing/" src/scenes/TestScene.tsx >"$WORK/TestScene.tsx"
mv "$WORK/TestScene.tsx" src/scenes/TestScene.tsx
if npx remotion still main "$WORK/missing.png" --frame=0 --gl=swangle >"$WORK/missing.log" 2>&1; then
  echo "Expected Remotion still to fail for a missing cue" >&2
  exit 1
fi
if ! grep -Fq 'cue missing is not in src/manifest.json (scene hook)' "$WORK/missing.log"; then
  cat "$WORK/missing.log" >&2
  exit 1
fi
echo "Missing cue: passed"

echo "Remotion scaffold: 4 checks passed"
