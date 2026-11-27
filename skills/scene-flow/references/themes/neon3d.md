# Neon3d theme

Neon3d is a sequence of short 3D vignettes on a dark neon stage with bloom. Each vignette is one idea
from the script. It starts on a spoken word and ends where the next vignette starts. Select it with
`--theme neon3d` when creating a project.

## Create and build a project

Create the project from the skill directory. Pass a recording with `--voice` to prepare it during
project creation.

```bash
python3 "<skill>/scripts/new-project.py" "<folder>" --name "Tên video" --voice "<recording>" --theme neon3d
cd "<folder>"
```

The project root gets `vignettes.json`, a `vignettes/` folder with one module per vignette, and a sample
`SCRIPT.md` about AI reward hacking. Replace the sample script, vignettes, and anchors with your own.
Run the normal alignment steps to create `syl-times.json`, then build with `bash scripts/make.sh`.
Before `plan-beats.py`, set `SCENES` in `scripts/plan-beats.py` to cover every sentence of `SCRIPT.md`,
for example one entry per vignette. The default `SCENES` covers only sentences 1 to 5, and
`align-asr.py` fails on a longer script.

```bash
python scripts/asr.py small
python scripts/plan-beats.py
python scripts/align-asr.py
python scripts/syl-times.py
python scripts/fix-syl.py
bash scripts/make.sh
```

`scripts/build.py` validates `vignettes.json`, resolves every anchor against `syl-times.json`, and
prints a vignette table with each id, transition, anchor, start, and end. Fix any reported error before
previewing. Do not run `scripts/build.py` alone; it does not add captions.

## `vignettes.json` structure

The root object has one `vignettes` list. Vignettes play in list order. The limits on each field are in
[Contracts](#contracts).

| Field | Rule |
|---|---|
| `id` | Lowercase letters, digits, `-` or `_`. The module is `vignettes/<id>.js`. Ids are unique. |
| `anchor` | `{ "sentence": n, "word": "..." }`. The vignette starts when that word is spoken. The first vignette has no anchor and starts at 0. |
| `beats` | Optional object of name to anchor. Each beat must fall inside its own vignette. The module reads it with `kit.beat(name)`. |
| `in` | `{ "kind": "cut" \| "fly" \| "flash", "dur": seconds }`. Default kind `cut`. `dur` is optional. |

The last vignette ends when the end card starts. The end card waits for the last spoken syllable, so it never
covers the narration.

## Look

The look is a dark violet night with neon light. Everything glows against near-black, and only a few parts
glow hard enough to bloom.

- **Palette roles.** `look.json` names every colour by role. `primary` is the main hue and the default
  colour of `neon()`. `secondary` is the second hue for characters and beams. `accent` carries highlights,
  label glow, and trails. `highlight` marks rewards, exits, and shortcuts. `good` and `bad` mark passes and
  failures. `ink`, `muted`, and `soft` are text colours. Vignettes read them as `PALETTE.<role>`. The page
  reads them as CSS variables such as `--ink`, `--muted`, `--soft`, and `--bg-canvas`.
- **Depth.** `kit.stage()` builds the world: a vertical gradient sky, distance fog that swallows the
  background, and a dark ground disc that fades out before the horizon, with a faint grid. Objects cast no
  shadows. A `halo()` pool of coloured light on the ground anchors them instead.
- **Surface.** `neon(color)` is a toon material that runs from a dark low colour to the bright hue over the
  object's height, with a hot rim on the silhouette. `glow(color, intensity)` is a flat emissive material.
  Only colours brighter than 1.0 cross the bloom threshold, so use `glow` for eyes, tips, trails, and
  particles, and `neon` for bodies. The page adds a soft screen vignette and filmic tone mapping.
- **Shapes.** The sample models are built from Three.js primitives such as boxes, cylinders, tori, and
  spheres, with rounded edges on characters and thin glowing tubes for paths.
- **Density.** One idea per vignette. One hero, a few supporting props, and at most one short label.
- **Type.** Be Vietnam Pro, heavy weight. `kit.type()` writes a short label as an `.nv-text` element with a
  coloured glow and a blinking `.nv-caret`. The sample labels are short uppercase phrases. Captions are
  heavy white words with a dark outline, and the spoken word turns `caption.lit`.

`look.json` in the project root sets every colour and the background. Change the look there. Do not change
`theme.css`, `assets/neon3d/kit/look.js`, or the colours in a sample vignette. The project's `look.json`
holds the current values.

At build time `build.py` writes the file into the page as `window.SF_LOOK`. The kit builds `PALETTE` and the
`stage()` defaults from it. `scripts/look.py` checks every value on each build. A bad value stops the build
and the message names the key.

| `look.json` key | Drives |
|---|---|
| `palette.primary` | `PALETTE.primary`, the main hue. The default colour of `neon()`. Tints the sky and grid when `background.sky` is `null`. |
| `palette.secondary` | `PALETTE.secondary`, the second hue for characters and beams. |
| `palette.accent` | `PALETTE.accent`, highlights, label glow, and trails. |
| `palette.highlight` | `PALETTE.highlight`, rewards, exits, and shortcuts. |
| `palette.good` | `PALETTE.good`, passes and healthy states. |
| `palette.bad` | `PALETTE.bad`, alerts and failures. |
| `palette.ink` | `PALETTE.ink`, the overlay text and the page text (`--ink`). |
| `palette.muted` | The corner watermark text (`--muted`). |
| `palette.soft` | The end-card slogan (`--soft`). |
| `background.canvas` | `PALETTE.bg`, the page colour (`--bg-canvas`), the outline around captions, and the bottom of the sky. |
| `background.glow` | The centre of the page's radial background. |
| `background.edge` | The edge of the page's radial background. |
| `background.sky` | The top of the 3D sky. `null` mixes `fog` toward `primary`. |
| `background.fog` | `PALETTE.fog`, the distance fog, the middle of the sky, and the default `stage({ fog })`. |
| `background.floor` | The ground disc. `null` mixes `canvas` toward `fog`. |
| `background.grid` | Shows the grid on the ground, drawn darker than the sky colour. |
| `background.ground` | Shows the ground disc. |
| `caption.lit` | The word being spoken (`karaoke.py`). |
| `caption.unlit` | Words not yet spoken (`karaoke.py` and `--caption-unlit`). |

Rules for new vignettes and models:

- Use `PALETTE.<role>` only, never raw hex. `PALETTE` holds the palette roles, `bg` (the canvas), and `fog`.
  If a scene needs a mood that no role gives, add a role to `look.json` and use it.
- The sample still has raw hex in five scenes: the `fog` and `top` values that `watch`, `metr`, `o3`,
  `reward`, and `monitor` pass to `stage()`, plus the white glints in `reward-core` and `thought-graph`. They
  match no role, so they stay. Do not copy them.
- In `model.json`, a colour option holds the role name that the vignette passes, such as `"accent"` for
  `PALETTE.accent`. No script reads these values.

## Motion grammar

Neon3d moves like a slow camera in a dark set. The camera drifts for the whole vignette. Objects arrive on
spoken words. The seams between vignettes carry the energy.

**Transitions.** Set each one in the vignette's `in` field. The stage shader in `stage.part` draws all three.

| Kind | Character | When to use | Build rule |
|---|---|---|---|
| `cut` | Hard cut on the anchor word. | The default. A new idea that needs no link to the last one. | The voice must have a short quiet window just before the anchor. |
| `fly` | The camera turns to the previous vignette's `portal()` object and dives into it until its colour fills the frame. The new vignette pulls back out of the same colour. | One idea leads into the next: a screen, a door, a core that the story enters. | The previous module must return `portal()`. `dur` has a ceiling relative to the previous vignette. |
| `flash` | A short capped white flash with time-seeded glitch slices and a colour split. | A twist, a reveal, a shock. Use it sparingly. | A cap on flashes per second, per WCAG 2.3.1. The shader caps flash brightness. |

**Camera moves.** Every sample vignette moves its camera. Pick one move per vignette.

- `kit.dolly(camera, t, { from, to, look })` is a slow push-in or drift from one pose to another, with eased
  ends. Use it to approach the hero or to reveal it. A `curve` of `"out"` starts fast and settles.
- `kit.orbit(camera, t, { center, radius, height, speed })` circles the subject at a steady rate. Use it for a
  system, a graph, or a group of screens that reads better from several sides. A negative `speed` turns the
  other way.

**Entry patterns.**

- `kit.pop(t, start)` scales an object in with a small overshoot and a settle. Drive `group.scale` with it and
  start it on a beat from `kit.beat(name)`. Stagger several objects by a small step.
- `kit.type(text, { start })` types a label character by character with a blinking caret. Start it on the
  beat of the word it names.
- `kit.trail(points)` sends a glowing head along a dim path. It loops by default. `update(t, x)` places the
  head at a fraction of the path, so a beat can drive it. Use it for a route, a solution, or a shortcut.
- `kit.pixels()` lifts glowing cubes from a point and fades them as they rise. Use it for reward, energy, or
  data leaking out.
- `kit.ease` and `kit.progress` shape any other value over a window of local time.

**Sound.** Transitions between vignettes have no sound effects. The seam into the end card uses the same blur
push and sound cue as every scene cut. `add-sfx.py` ignores ledger cues for neon3d.

## Composition

- **One hero.** Each vignette has one main object, returned as `hero`. It takes the largest area and the
  brightest glow. Supporting props sit lower, smaller, or further back in the fog.
- **Centre the hero in the open band.** In 9:16 the open band runs from below the top watermark to above the
  caption band. Fill most of it with the hero. Frame the hero with the camera, not by moving the model: change
  `from`, `to`, `radius`, or the field of view until it fills the band.
- **Labels.** One short label per vignette. `kit.type()` centres it and places it near the top of the frame
  by default, above the hero. Keep that default unless the hero needs the space.
- **Ground the hero.** Put a `halo()` under it in its own colour, so it does not float on the dark floor.
- **Use colour for meaning.** Give the hero one role colour, and use `good`, `bad`, or `highlight` only on the
  part that carries that meaning.
- **Scale to content.** A vignette with several items, such as screens or nodes, should spread them across
  the band and pull the camera back, not shrink each item until it is hard to read.
- **Clear zones.** Keep the hero and labels clear of the caption band, the watermarks, and the frame edge.
  `tests/neon3d-check.mjs` measures this. The zones are in [Contracts](#contracts).

### 16:9 layout

`new-project.py ... --theme neon3d --format 16x9` copies `themes/neon3d/16x9/layout.css` into `parts/`. `build.py`
adds it after the theme CSS and sets the canvas and the stage renderer to the 16:9 frame. Read
[style.md §10](../style.md#10-formats) first.

- The kit reads the frame from `#root` through `assets/neon3d/kit/frame.js` and exposes it as `kit.W` and
  `kit.H`. Without a page, as in Node tests, it falls back to the 9:16 frame.
- Cameras keep their vertical field of view and gain width, so a pose built for 9:16 shows more of the scene
  at the sides. Move the camera closer or narrow the field of view when the subject looks small.
- `kit.type()` centres on `kit.W / 2`, and its default height scales with `kit.H`.
- Subtitles replace the captions: one plain white line on a dark box at the bottom, with no word lighting.
  Keep subjects and overlays inside the 16:9 safe zone, above the subtitle line.
- Write overlay positions from `kit.W` and `kit.H` when a vignette must work in both formats.
- Watermarks sit in the corners and the end card is centred.

## Vignette modules

Each module exports `build(kit)`. It runs once when the page loads and returns:

| Key | Required | Meaning |
|---|---|---|
| `scene` | yes | A `THREE.Scene`, usually from `kit.stage()`. |
| `camera` | yes | A Three.js camera, usually from `kit.camera(fov)`. |
| `update(t)` | yes | Poses the scene for local time `t`, in seconds since the vignette started. |
| `hero` | for checks | The main object, or a list of objects. The layout check keeps it clear of captions, watermarks, and the frame margin. |
| `portal()` | before a fly | Returns the object the camera dives into. Its `userData.portalColor` or material color sets the fill color. |

`update(t)` must depend on `t` only. It must not keep state between calls, because the renderer seeks
backward and forward. `build.py` rejects any vignette or kit file that contains these words, even in a
comment: `random`, `Date`, `performance`, `requestAnimationFrame`, `setAnimationLoop`, `setTimeout`,
`setInterval`, `Clock`, `Timer`, `getDelta`, `GlitchPass`, `FilmPass`, `fetch`, `XMLHttpRequest`,
`WebSocket`, and network URLs. Use `kit.rand(seed)` for seeded randomness.

## Kit

`assets/neon3d/kit/index.js` builds the `kit` object passed to `build`. The source files are the
reference for every option. Signatures and defaults are in [Contracts](#contracts).

| Group | Members |
|---|---|
| Look, `look.js` | `PALETTE` (roles from `look.json`), `stage({ fog })`, `neon(color)` toon material with rim light, `glow(color, intensity)` for bloom, `halo(color)`, `canvasTexture` |
| GLB, `glb.js` | `loadGlb`, `validateClip`, `cloneGlb`, `clipPose`; see [Models](#models) |
| Motion, `motion.js` | `clamp01`, `lerp`, `ease`, `progress`, `pop`, `rand`, `dolly`, `orbit`, `pixels`, `trail`, `type` |
| Frame, `frame.js` | `W` and `H`, the frame size |
| Per vignette | `THREE`, `id`, `layer`, `camera(fov)`, `beat(name)`, and `type(text, opts)` bound to the vignette's text layer |

The kit ships no characters or objects. The sample project's models in `vignettes/agent-bot/`, `holo-panel/`,
`maze-board/`, `reward-core/`, `server-tower/`, and `thought-graph/` show the theme's construction
style. Do not copy a channel's mascot.

## Models

The kit holds the look and the stage. Every character and object the script needs is a model:
an original module the agent builds once, or reuses from the channel library. Build and reuse
models with the `model-builder` sub-agent, or follow `agents/model-builder.md` yourself on hosts
without sub-agents.

A model lives in `vignettes/<name>/`, where `<name>` is kebab-case and is not a vignette id:

```text
vignettes/ship-name/
  ship-name.js     exports the factory
  model.json       name, theme, kind, factory, glb, clips, opts, scene_flow_version
  preview.png      one snapshot of the model
  ship-name.glb    optional
```

```js
// vignettes/ship-name/ship-name.js
export function shipName(kit, opts = {}) {
  return {
    group,             // root Object3D
    hero,              // Object3D or array, passed into the vignette's hero
    update(t, state),  // depends only on t; safe under out-of-order seeks
    portal,            // () => Object3D, the screen a fly transition enters
  };
}
```

- The factory takes everything from `kit` and never imports a kit file. It is `async` only when
  it loads a GLB.
- Vignettes import it with `import { shipName } from "./ship-name/ship-name.js";`. Do not list
  model folders in `vignettes.json`.
- `build.py` scans model folders with the same banned-API check as vignettes.
- GLB route: `const gltf = await kit.loadGlb("./vignettes/ship-name/ship-name.glb")`, then
  `const root = kit.cloneGlb(gltf)` and `const walk = kit.clipPose(root, gltf, "Walk")` in the
  factory, and `walk.pose(t)` in `update`. `kit.validateClip(modelName, clipName, vignetteId,
  names)` throws a clear error for a clip name the GLB lacks. `build.py` rejects GLBs that use
  Draco, meshopt, or KTX2.
- The channel library is `<channel>/library/<theme>/<name>/`, with the same files. Copy a library
  model into `vignettes/`; never import from the library.
- neon3d: build materials with `kit.neon`, `kit.glow`, and `kit.halo` so the model belongs to the
  theme. A vignette that ends in a `fly` transition must return `portal: () => model.portal()`.

## Contracts

These values are enforced by code or a check, or the agent must pass them exactly. Everything else in this
guide is guidance.

| Value | Meaning | Enforced by |
|---|---|---|
| Frame 1080 x 1920 for `9x16`, 1920 x 1080 for `16x9` | Page, `#root`, canvas, and renderer size. The kit falls back to 1080 x 1920 without a page. | `build.py` `FORMATS`, `theme.css`, `16x9/layout.css`, `kit/frame.js`; `neon3d-build-test.py` `test_page_is_1920x1080_with_plain_subtitles` |
| Frame margin 24 px | Hero and typed-label rectangles stay at least this far from each frame edge. | `tests/neon3d-check.mjs` `EDGE`, measured on the 9:16 frame |
| 9:16 caption band: `.kc` at `bottom: 684px`, `left: 120px`, `right: 300px`, one line of at most 22 characters, so the caption stays above y 1248 and inside x 120 to 780 | Hero and labels must not intersect the `#kara .kc` caption rectangle. | `theme.css` `.kc`; `tests/neon3d-check.mjs` |
| 9:16 watermarks `#watermark-top` and `#watermark-bottom` | Hero and labels must not intersect them. | `theme.css`; `tests/neon3d-check.mjs` |
| 9:16 safe zone: from 288 to 1248 px down and 120 to 888 px across, narrowing to 780 px below 840 px where TikTok's action rail widens | Every word and key item stays inside it; outside it goes only texture or decoration. | `npm run check`, `outside_safe_zone`; the hyperframes skill's `references/types/vertical.md`, "The platform's own UI" |
| 16:9 safe zone x 160 to 1760, y 80 to 900 | Subjects and overlays stay inside it. | style.md section 10; no automated check |
| 16:9 subtitle line y 960 to 1024 | One plain white line on a dark box, at most 56 characters, no word lighting. | `16x9/layout.css` `.kc` and `.kin`; `karaoke.py` `SUBTITLES`; style.md §10 |
| Type floors: body line 44 to 46 px / 600; time, number, or key label 62 px / 800; nothing below 40 px | Captions are 50 px / 800 in 9:16 and subtitles 44 px / 600 in 16:9. `kit.type()` defaults to 62 px / 800. | style.md §3; `theme.css` `.kin` and `.nv-text`; `16x9/layout.css` `.kin`; `kit/motion.js` `type` default; no build check rejects a smaller `size` |
| `id` matches `[a-z0-9][a-z0-9_-]*`, unique, with `vignettes/<id>.js` | Vignette id and module. | `build.py` `resolve_vignettes`; `test_missing_module` |
| First vignette has no `anchor` and starts at 0 | | `build.py` `resolve_vignettes` |
| Anchors strictly increase and resolve before the voice ends | | `build.py`; `test_anchors_not_increasing`, `test_anchor_at_or_after_voice_end` |
| Each beat falls inside its own vignette | | `build.py` `check_vignettes` |
| `in.kind`: `cut`, `fly`, or `flash`; default `cut` | | `build.py` `NEON_KINDS` |
| `in.dur`: 0.2 to 2.0 s; default 0.9 for `fly`, 0.3 otherwise | | `build.py` `resolve_vignettes`, `FLY_DUR` |
| `cut`: a 20 ms window below -45 dBFS in the 0.4 s before the anchor | | `build.py` `quiet_windows`, `check_vignettes`; `test_cut_without_quiet` |
| `fly`: previous module returns `portal()`; `dur` at most 60% of the previous vignette | | `build.py` `check_vignettes`; `stage.part` `setupNeon`; `test_fly_without_portal` |
| `flash`: at most 3 in any 1 s | WCAG 2.3.1. The shader caps the flash brightness. | `build.py` `check_vignettes`; `stage.part` `FLASH_CAP`; `test_more_than_three_flashes_per_second` |
| End card starts at the later of last vignette start + 2.5 s and last spoken syllable + 0.3 s | | `build.py` |
| `build(kit)` returns `scene` (a `THREE.Scene`), `camera`, and `update` | Setup fails otherwise. | `stage.part` `setupNeon` |
| Banned words in vignette, model, and kit files | The list in [Vignette modules](#vignette-modules). | `build.py` `NEON_BANNED`; `tests/neon3d-check.mjs` `BANNED`; `test_banned_api`, `test_banned_api_in_model_module` |
| GLB without Draco, meshopt, or KTX2 | | `build.py` `GLB_UNSUPPORTED`; `test_compressed_glb` |
| `look.json` colour: `#RRGGBB` or the name of a role that holds `#RRGGBB` | `sky` and `floor` also accept `null`; `grid` and `ground` are booleans. | `scripts/look.py` `SPEC`; `test_rejects_bad_look_colour`, `test_missing_look_json` |
| Bloom threshold 1.0 | Only colours brighter than 1.0 bloom. | `stage.part` `UnrealBloomPass` |
| `camera(fov = 40)` | Perspective camera with the frame's aspect. | `kit/index.js` |
| `stage({ fog = PALETTE.fog, top = background.sky, bottom = PALETTE.bg, near = 10, far = 36, ground, grid })` | `ground` and `grid` default to `look.json`. | `kit/look.js` |
| `neon(color = PALETTE.primary, { low, high, rim, bottom = 0, top = 2, rimGain = 1.6, rimPower = 2.4, glow = 0 })` | `bottom` and `top` are the height range of the gradient. | `kit/look.js` |
| `glow(color = PALETTE.accent, intensity = 2.2, { fog = true, opacity = 1 })` | | `kit/look.js` |
| `halo(color = PALETTE.primary, radius = 1.4, intensity = 1.2)` | | `kit/look.js` |
| `dolly(camera, t, { from, to, look = [0, 1, 0], lookFrom, start = 0, dur = 4, curve = "inOut" })` | | `kit/motion.js` |
| `orbit(camera, t, { center = [0, 1, 0], radius = 8, height = 3, angle = 0, speed = 0.15, look })` | `speed` in radians per second. | `kit/motion.js` |
| `ease(x, kind = "inOut")`, kinds `linear`, `in`, `out`, `inOut`, `back`; `progress(t, start, dur)` | | `kit/motion.js` |
| `pop(t, start = 0, dur = 0.55)` | | `kit/motion.js` |
| `rand(seed = 1)` | Returns a seeded generator. | `kit/motion.js` |
| `pixels({ color = PALETTE.accent, count = 24, origin, spread = 0.6, height = 2.2, size = 0.07, speed = 0.35, seed = 7 })` | Returns `{ object, update }`. | `kit/motion.js` |
| `trail(points, { color = PALETTE.accent, radius = 0.05, length = 0.25, speed = 0.3, dim = 0.22, closed = false, segments = 160 })` | Returns `{ object, curve, update }`. | `kit/motion.js` |
| `type(text, { x = kit.W / 2, y = kit.H * 5 / 32, size = 62, color = PALETTE.ink, glowColor = PALETTE.primary, start = 0, cps = 18, caret = true })` | Default y is 300 in 9:16. Returns `{ element, update }`. | `kit/motion.js` |
| `clipPose(root, gltf, clipName, { speed = 1, phase = 0, loop = true })` | Returns `{ mixer, clip, pose }`. | `kit/glb.js` |

## Checks

From a scene-flow source checkout, run the layout and determinism check on a built project:

```bash
CHROME_PATH="<path-to-chrome-headless-shell>" node "<checkout>/tests/neon3d-check.mjs" "<project>"
```

It scans for banned APIs, seeks each vignette out of order and compares frame hashes, rejects blank
frames, checks hero and label rectangles against captions, watermarks, and the frame edge, and fails on
console errors. It prints a budget table and ends with `NEON3D CHECK: PASSED` or
`NEON3D CHECK: FAILED - <reason>`. It runs WebGL in software, so a 9-vignette project takes several
minutes. Image quality and timing against the voice still need a contact sheet and a human viewer:

```bash
npx --yes hyperframes@0.9.84 snapshot --at "<t1>,<t2>" --no-end --timeout 170000 -o snapshots/neon3d
```

Render with the hardware GPU and check that the second line of the render summary says `hardware gpu`:

```bash
npx --yes hyperframes@0.9.84 render "<project>" --browser-gpu --player-ready-timeout 180000 -o out.mp4
```

On Intel Iris Xe, a 52.9-second sample took 129 seconds at `--quality draft` with 3 workers. SwiftShader
used 1 worker and captured 0.275 frames per second, about 96 minutes for the same video.
