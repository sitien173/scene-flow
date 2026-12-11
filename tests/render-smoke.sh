#!/usr/bin/env bash
# Scaffold a Remotion theme project, type-check, lint, render 3 fixed frames
# forward and in reverse order to verify pixel determinism, and run check.mjs.
# A project with fly transitions (neon3d) or move transitions (toon3d) also gets a same-session check: one mounted canvas seeks A, B, C, B, A, C, A, B
# across a fly. Each repeat must match the first capture of its frame, and the 3 frames must differ from each other.
# That catches state that a seek leaves in the canvas, and a canvas that is frozen or blank.
# usage: bash tests/render-smoke.sh <theme> <format> [--fixture <dir>]
set -euo pipefail

THEME="${1:?usage: render-smoke.sh <theme> <format> [--fixture <dir>]}"
FORMAT="${2:?usage: render-smoke.sh <theme> <format> [--fixture <dir>]}"
shift 2
FIXTURE=""
while [[ $# -gt 0 ]]; do
  case "$1" in
    --fixture)
      FIXTURE="${2:?--fixture requires a directory}"
      shift 2
      ;;
    --fixture=*)
      FIXTURE="${1#--fixture=}"
      shift
      ;;
    *)
      echo "Unknown option: $1" >&2
      exit 2
      ;;
  esac
done

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
SKILL="$ROOT/skills/scene-flow"
WORK="$(mktemp -d "${TMPDIR:-/tmp}/sf-render-smoke.XXXXXX")"
trap 'rm -rf "$WORK"' EXIT

if [[ -n "$FIXTURE" ]]; then
  [[ "$FIXTURE" = /* ]] || FIXTURE="$ROOT/$FIXTURE"
  if [[ ! -d "$FIXTURE" ]]; then
    echo "Fixture directory not found: $FIXTURE" >&2
    exit 1
  fi
  SF_SKIP_REMOTION_SKILLS=1 python3 "$SKILL/scripts/new-project.py" "$WORK/demo" \
    --name "Demo" --theme "$THEME" --format "$FORMAT" >/dev/null
  cd "$WORK/demo"
  cp "$FIXTURE/cues.json" cues.json
  cp "$FIXTURE/SCRIPT.md" SCRIPT.md

  # Replace src/scenes with the fixture scenes; make.sh then writes src/manifest.json from cues.json.
  python3 - "$FIXTURE" <<'PY'
import shutil
import sys
from pathlib import Path

fixture = Path(sys.argv[1])
scenes_dir = Path("src/scenes")
if scenes_dir.exists():
    shutil.rmtree(scenes_dir)
shutil.copytree(fixture / "scenes", scenes_dir)
PY

  VOICE_SECONDS="$(python3 - <<'PY'
import json
out = []
time = 0.3
sentence = 0
for line in open("SCRIPT.md", encoding="utf-8"):
    if not line.strip() or line.strip().startswith(("#", "-", ">", "|")):
        continue
    sentence += 1
    for word in line.split():
        out.append({"i": sentence, "syl": word, "s": round(time, 2), "e": round(time + 0.3, 2)})
        time += 0.4
json.dump(out, open("syl-times.json", "w", encoding="utf-8"), ensure_ascii=False)
print(f"{time + 1.0:.2f}")
PY
)"
  ffmpeg -v error -y -f lavfi -i anullsrc=r=44100:cl=mono -t "$VOICE_SECONDS" -c:a libmp3lame -q:a 9 assets/audio/voiceover.mp3
  bash scripts/make.sh >/dev/null
else
  SF_SKIP_REMOTION_SKILLS=1 bash "$ROOT/tests/theme-fixture.sh" "$WORK" \
    --theme "$THEME" --format "$FORMAT" >/dev/null
  cd "$WORK/demo"
fi

# Run the browser steps with a scratch HOME, so the developer's ~/.config/scene-flow/.env is never read.
# npm keeps its real cache folder, and the Remotion browser lives in the project's node_modules/.remotion.
NPM_CACHE="$(npm config get cache)"
export HOME="$WORK/home"
mkdir -p "$HOME"
export npm_config_cache="$NPM_CACHE"
# The scratch HOME must be the one that node sees, or a lookup could still read the developer's .env.
if [[ "$(node -e 'console.log(require("os").homedir())')" != "$WORK/home" ]]; then
  echo "render-smoke: the scratch HOME is not in effect" >&2
  exit 1
fi

if ! node --input-type=module -e 'import {findChrome} from "./scripts/cdp.mjs"; try { findChrome(); } catch { process.exitCode = 1; }'; then
  npx remotion browser ensure
fi

# toon3d only: mark the first unit of each caption as a key, in this scratch project only, so that check.mjs measures the lit key style.
if [[ "$THEME" == toon3d ]]; then
  node --input-type=module -e '
    import {readFileSync, writeFileSync} from "node:fs";
    const m = JSON.parse(readFileSync("src/manifest.json", "utf8"));
    for (const cap of m.captions) if (cap.units.length) cap.units[0].key = true;
    writeFileSync("src/manifest.json", JSON.stringify(m));
  '
fi

# Render with the browser that findChrome picked, so a run with no network does not download another one.
CHROME="$(node --input-type=module -e 'import {findChrome} from "./scripts/cdp.mjs"; console.log(findChrome());')"

npx tsc --noEmit
python3 scripts/lint.py

read -r F1 F2 F3 < <(node --input-type=module -e '
  import {readFileSync} from "node:fs";
  import {toFrames} from "./src/lib/time.ts";
  const {end, fps} = JSON.parse(readFileSync("src/manifest.json", "utf8"));
  const total = toFrames(end, fps);
  const f1 = Math.min(total - 1, Math.round(0.5 * fps));
  const f2 = Math.floor(total / 2);
  const f3 = Math.max(0, total - Math.round(0.5 * fps));
  console.log(f1, f2, f3);
')

mkdir -p "$WORK/fwd" "$WORK/rev"
for f in "$F1" "$F2" "$F3"; do
  npx remotion still main "$WORK/fwd/${f}.png" --frame="$f" --gl="${SF_GL:-swangle}" --browser-executable="$CHROME" >/dev/null
done
for f in "$F3" "$F2" "$F1"; do
  npx remotion still main "$WORK/rev/${f}.png" --frame="$f" --gl="${SF_GL:-swangle}" --browser-executable="$CHROME" >/dev/null
done

for f in "$F1" "$F2" "$F3"; do
  h_fwd="$(sha256sum "$WORK/fwd/${f}.png" | cut -d' ' -f1)"
  h_rev="$(sha256sum "$WORK/rev/${f}.png" | cut -d' ' -f1)"
  if [[ "$h_fwd" != "$h_rev" ]]; then
    echo "Non-deterministic frame $f: forward=$h_fwd reverse=$h_rev" >&2
    exit 1
  fi
done
echo "Determinism ($THEME $FORMAT frames $F1,$F2,$F3): 3 passed"

node --input-type=module <<'JS'
import {createHash} from "node:crypto";
import {readFileSync} from "node:fs";
import {findChrome} from "./scripts/cdp.mjs";
import {loadProject, withComposition} from "./scripts/check.mjs";

const manifest = JSON.parse(readFileSync("src/manifest.json", "utf8"));
const rows = manifest.theme?.vignettes ?? [];
const flies = rows.map((row, k) => k).filter((k) => k > 0 && rows[k].in.kind === "fly");
// toon3d has no fly row, so its camera moves between vignettes (kind "move") take the same check.
if (!flies.length) {
  flies.push(...rows.map((row, k) => k).filter((k) => k > 0 && rows[k].in.kind === "move" && rows[k].in.dur > 0));
}
if (!flies.length) {
  console.log("Same-session: no fly or move transition, skipped");
} else {
  const k = flies.find((j) => rows[j - 1].id === "aware") ?? flies[0];
  const {t, in: {dur}} = rows[k];
  const project = await loadProject();
  // A fly ends at t. A toon3d move starts at t and runs for dur.
  const move = rows[k].in.kind === "move";
  const A = project.toFrame(move ? t - 0.4 : t - dur - 0.4);
  const B = project.toFrame(move ? t + dur / 2 : t - dur / 2);
  const C = project.toFrame(move ? t + dur + 0.2 : t + 0.2);
  const order = [A, B, C, B, A, C, A, B];
  if (new Set([A, B, C]).size !== 3) {
    console.error(`Same-session: frames ${A},${B},${C} must be 3 different frames`);
    process.exit(1);
  }
  const first = new Map();
  let bad = 0;
  await withComposition(project, findChrome(), async ({seek, evaluate}) => {
    for (const frame of order) {
      await seek(frame);
      // The toon3d Stage marks its canvas with the frame it holds after each draw. Wait for that mark. A canvas without
      // the mark (neon3d) waits for 2 animation frames after the seek.
      await evaluate(`new Promise((resolve, reject) => {
        if (document.querySelector('canvas').dataset.toonFrame === undefined) {
          requestAnimationFrame(() => requestAnimationFrame(resolve));
          return;
        }
        const end = performance.now() + 10000;
        const poll = () => {
          if (document.querySelector('canvas').dataset.toonFrame === '${frame}') resolve(true);
          else if (performance.now() > end) reject(new Error('canvas did not draw frame ${frame}'));
          else requestAnimationFrame(poll);
        };
        poll();
      })`);
      const url = await evaluate("document.querySelector('canvas').toDataURL('image/png')");
      const hash = createHash("sha256").update(url).digest("hex");
      if (!first.has(frame)) {
        first.set(frame, hash);
      } else if (first.get(frame) !== hash) {
        console.error(`Same-session mismatch: frame ${frame} differs from its first capture (sequence ${order.join(",")})`);
        bad++;
      }
    }
  });
  // A frozen or blank canvas gives the same hash for every frame. The 3 frames show different moments of a fly, so
  // their first captures must differ from each other.
  const hashes = [...first.values()];
  if (new Set(hashes).size !== hashes.length) {
    console.error(`Same-session: frames ${[...first.keys()].join(",")} gave equal hashes, so the canvas did not change between seeks`);
    bad++;
  }
  if (bad) {
    process.exit(1);
  }
  console.log(`Same-session (${rows[k - 1].id} to ${rows[k].id}, frames ${order.join(",")}): ${order.length} captures matched`);
}
JS

# toon3d only: at the midpoint of a transition, the near surface must cover the scene. A bead core or a halo that shows
# through the surface is a bright speck, and nothing else on the surface is that bright. For toon3d the canvas mark and
# at least one full-cover frame are required. Other themes skip this check.
if [[ "$THEME" == toon3d ]]; then
node --input-type=module <<'JS'
import {readFileSync} from "node:fs";
import {findChrome} from "./scripts/cdp.mjs";
import {loadProject, withComposition} from "./scripts/check.mjs";

const rows = JSON.parse(readFileSync("src/manifest.json", "utf8")).theme?.vignettes ?? [];
const moves = rows.map((row, k) => k).filter((k) => k > 0 && rows[k].in.kind === "move" && rows[k].in.dur > 0);
const project = await loadProject();
const BRIGHT = `(() => {
  const canvas = document.querySelector('canvas');
  const copy = document.createElement('canvas');
  copy.width = canvas.width;
  copy.height = canvas.height;
  const g = copy.getContext('2d');
  g.drawImage(canvas, 0, 0);
  const data = g.getImageData(0, 0, copy.width, copy.height).data;
  let bright = 0;
  for (let i = 0; i < data.length; i += 4) if (Math.min(data[i], data[i + 1], data[i + 2]) >= 246) bright++;
  return {bright, fill: canvas.dataset.toonFill};
})()`;
let covered = 0;
let marked = false;
const bad = [];
await withComposition(project, findChrome(), async ({seek, evaluate}) => {
  for (const k of moves) {
    const mid = project.toFrame(rows[k].t + rows[k].in.dur / 2);
    for (const frame of [mid - 1, mid, mid + 1]) {
      await seek(frame);
      // The toon3d Stage marks the canvas with the frame it holds after each draw. Wait for this frame's mark; a missing or
      // stale mark after 10 s fails the check.
      await evaluate(`new Promise((resolve, reject) => { const end = performance.now() + 10000; const poll = () => { const m = document.querySelector('canvas').dataset.toonFrame; if (m === '${frame}') resolve(true); else if (performance.now() > end) reject(new Error('canvas mark is ' + m + ', not frame ${frame}')); else requestAnimationFrame(poll); }; poll(); })`);
      const {bright, fill} = await evaluate(BRIGHT);
      if (fill === undefined) {
        continue;
      }
      marked = true;
      const s = Number.parseFloat(fill);
      if (Number.isFinite(s) && Math.abs(s) <= 0.5) {
        covered++;
        if (bright > 50) bad.push(`${rows[k - 1].id} to ${rows[k].id} frame ${frame}: ${bright} bright pixels over the near surface`);
      }
    }
  }
});
if (!marked) {
  console.error("Wipe cover: the canvas has no toon mark");
  process.exit(1);
} else if (!covered) {
  console.error("Wipe cover: no frame at the midpoint of a transition shows the near surface");
  process.exit(1);
} else if (bad.length) {
  console.error("Wipe cover mismatch:\n" + bad.join("\n"));
  process.exit(1);
} else {
  console.log(`Wipe cover: ${covered} frame(s) with the near surface fully across the lens, no bright speck`);
}
JS
else
  echo "Wipe cover: $THEME has no toon3d wipe, skipped"
fi

npm run check
