#!/usr/bin/env bash
# Exercise the Remotion tools against a real scaffold and browser.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
WORK="$(mktemp -d "${TMPDIR:-/tmp}/sf-check-test.XXXXXX")"
trap 'rm -rf "$WORK"' EXIT

SF_SKIP_REMOTION_SKILLS=1 bash "$ROOT/tests/theme-fixture.sh" "$WORK" --theme cleanui >/dev/null
cd "$WORK/demo"

# Run every later command with a temporary HOME, so the developer's ~/.config/scene-flow/.env is never read.
export HOME="$WORK/home"
mkdir -p "$HOME/.config/scene-flow"
env_file="$HOME/.config/scene-flow/.env"
printf 'CHROME_PATH=/bin/true\n' >"$env_file"
chmod 644 "$env_file"
if node --input-type=module -e 'import {findChrome} from "./scripts/cdp.mjs"; findChrome();' 2>"$WORK/env.err"; then
  echo "Expected findChrome to reject a .env that other users can read" >&2
  exit 1
fi
grep -Fq 'is readable by other users. Run: chmod 600' "$WORK/env.err" || { cat "$WORK/env.err" >&2; exit 1; }
chmod 600 "$env_file"
test "$(node --input-type=module -e 'import {findChrome} from "./scripts/cdp.mjs"; console.log(findChrome());')" = /bin/true
rm "$env_file"
echo ".env permission check: 2 passed"
if ! node --input-type=module -e 'import {findChrome} from "./scripts/cdp.mjs"; try { findChrome(); } catch { process.exitCode = 1; }'; then
  npx remotion browser ensure
fi

node --input-type=module <<'JS'
import {readFileSync, writeFileSync} from 'node:fs';
const path = 'src/manifest.json';
const manifest = JSON.parse(readFileSync(path, 'utf8'));
manifest.scenes = manifest.scenes.slice(0, 2);
manifest.seams = manifest.seams.slice(0, 1);
manifest.end = manifest.scenes.at(-1).end;
writeFileSync(path, JSON.stringify(manifest));
JS

cat >src/scenes/index.ts <<'TS'
import {Overflow, Unsafe} from './TestScene';

export const SCENES = {hook: Overflow, ch1: Unsafe};
TS
cat >src/scenes/TestScene.tsx <<'TSX'
import {AbsoluteFill, useCurrentFrame} from 'remotion';

const box = {position: 'absolute', left: 220, top: 400, fontSize: 48, color: 'white'} as const;

export function Overflow() {
  return <AbsoluteFill id="w-hook" style={{backgroundColor: 'black'}}>
    <div id="overflow-label" style={{...box, width: 40, height: 56, whiteSpace: 'nowrap'}}>Overflows</div>
    <div id="small-label" style={{...box, fontSize: 32}}>Small</div>
    <div id="dim-label" style={{...box, top: 640, color: 'rgb(90 90 90)'}}>Dim text</div>
  </AbsoluteFill>;
}

export function Unsafe() {
  const frame = useCurrentFrame();
  return <AbsoluteFill id="w-ch1" style={{backgroundColor: 'black'}}>
    <div id="unsafe-label" style={{...box, top: frame < 1 ? 40 : 560}}>Unsafe at the cut</div>
  </AbsoluteFill>;
}
TSX

status=0
npm run check >"$WORK/bad.log" 2>&1 || status=$?
if [[ "$status" != 1 ]] || ! grep -Eq '#overflow-label.*overflow' "$WORK/bad.log" ||
    ! grep -Eq '#unsafe-label.*safe-zone' "$WORK/bad.log" ||
    ! grep -Eq '#small-label.*text-size' "$WORK/bad.log" ||
    ! grep -Eq '#dim-label.*contrast' "$WORK/bad.log" ||
    ! grep -Eq '#(overflow|small)-label.*overlap.*#(overflow|small)-label' "$WORK/bad.log"; then
  cat "$WORK/bad.log"
  echo "Expected exit 1 with overflow, safe-zone, size, contrast and overlap errors (got $status)" >&2
  exit 1
fi
echo "Overflow, unsafe seam frame, text size, contrast and overlap: 5 passed"

node scripts/snapshot.mjs --at 0.5 -o "$WORK/stills"
node scripts/snapshot.mjs --at 0.5 --zoom '#overflow-label' -o "$WORK/crops"
python3 - "$WORK" <<'PY'
from pathlib import Path
import struct
import sys

for folder, expected in (("stills", (1080, 1920)), ("crops", (40, 56))):
    path = Path(sys.argv[1], folder, "0.5.png")
    assert path.is_file(), f"snapshot did not write {folder}/0.5.png"
    header = path.read_bytes()[:24]
    assert header[:8] == b"\x89PNG\r\n\x1a\n", f"{folder}: not a PNG"
    size = struct.unpack(">II", header[16:24])
    assert size == expected, f"{folder}: expected {expected}, got {size}"
print("Full-size and cropped PNGs: 2 passed")
PY

sed -e "s/width: 40, height: 56/width: 'max-content', height: 'auto'/" \
    -e 's/fontSize: 32/top: 500/' \
    -e "s/rgb(90 90 90)/white/" \
    -e 's/frame < 1 ? 40 : 560/560/' \
    -e '/const frame = useCurrentFrame();/d' \
    -e 's/, useCurrentFrame//' src/scenes/TestScene.tsx >"$WORK/TestScene.tsx"
mv "$WORK/TestScene.tsx" src/scenes/TestScene.tsx

status=0
npm run check >"$WORK/good.log" 2>&1 || status=$?
if [[ "$status" != 0 ]] || ! grep -Fxq 'check: 0 error(s)' "$WORK/good.log"; then
  cat "$WORK/good.log"
  echo "Expected the repaired scenes to pass check (got $status)" >&2
  exit 1
fi
echo "Repaired scenes: 1 passed"
