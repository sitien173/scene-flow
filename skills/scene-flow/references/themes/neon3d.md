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

`build.py` stops with `missing vignette module` for each `vignettes.json` row that has no `src/vignettes/<id>.tsx`. The vignette before a `fly` row must export `PORTAL_COLOR`.

The project root gets `vignettes.json` and a sample `SCRIPT.md` about AI reward hacking, and `src/vignettes/` gets one
React component per vignette, with the models in `src/vignettes/models/`. Replace the sample script, vignettes, and anchors with your own.
Run the normal alignment steps to create `syl-times.json`, then build with `bash scripts/make.sh`.
Before `plan-beats.py`, set `SCENES` in `scripts/plan-beats.py` to cover every sentence of `SCRIPT.md`,
for example one entry per vignette. The default `SCENES` covers only sentences 1 to 5, and
`align-asr.py` fails on a longer script.

```bash
python scripts/asr.py small
python scripts/plan-beats.py
python scripts/align-asr.py
bash scripts/make.sh
```

`scripts/build.py` validates `vignettes.json`, resolves every anchor against `syl-times.json`, writes the vignette rows into
`src/manifest.json`, and prints a vignette table with each id, transition, anchor, start, and end. Fix any reported
error before previewing. Do not run `scripts/build.py` alone; it does not add captions or sound. Preview with
`npx remotion studio`, one vignette at a time while the video is long.

## `vignettes.json` structure

The root object has one `vignettes` list. Vignettes play in list order. The limits on each field are in
[Contracts](#contracts).

| Field | Rule |
|---|---|
| `id` | Lowercase letters, digits, `-` or `_`. The component is `src/vignettes/<id>.tsx`, registered in `src/vignettes/index.ts`. Ids are unique. |
| `anchor` | `{ "sentence": n, "word": "..." }`. The vignette starts when that word is spoken. The first vignette has no anchor and starts at 0. |
| `beats` | Optional object of name to anchor. Each beat must fall inside its own vignette. The component reads it with `clock.beat(name)`. |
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
  reads them as CSS variables such as `--ink`, `--muted`, `--soft`, and `--bg-canvas`, which `theme/Stage.tsx` sets from
  `manifest.look`.
- **Depth.** `useStage()` builds the world: a vertical gradient sky, distance fog that swallows the
  background, and a dark ground disc that fades out before the horizon, with a faint grid. Objects cast no
  shadows. A `halo()` pool of coloured light on the ground anchors them instead.
- **Surface.** `neon(color)` is a toon material that runs from a dark low colour to the bright hue over the
  object's height, with a hot rim on the silhouette. `glow(color, intensity)` is a flat emissive material.
  Only colours brighter than the bloom threshold in `kit/bloom.tsx` bloom, so use `glow` for eyes, tips, trails, and
  particles, and `neon` for bodies. The canvas adds a soft screen vignette and filmic tone mapping.
- **Shapes.** The sample models are built from Three.js primitives such as boxes, cylinders, tori, and
  spheres, with rounded edges on characters and thin glowing tubes for paths.
- **Density.** One idea per vignette. One hero, a few supporting props, and at most one short label.
- **Type.** Be Vietnam Pro, heavy weight. A vignette exports a `LABEL`, and `theme/Stage.tsx` types it as an `.nv-text` element with a
  coloured glow and a blinking `.nv-caret`. The sample labels are short uppercase phrases. Captions are
  heavy white words with a dark outline, and the spoken word turns `caption.lit`.

`look.json` in the project root sets every colour and the background. Change the look there. Do not change
`theme.css`, `src/theme/kit/look.ts`, or the colours in a sample vignette. The project's `look.json`
holds the current values.

At build time `build.py` copies the file into the manifest `look` key. `kit/look.ts` builds `PALETTE` and the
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
| `caption.lit` | The word being spoken (`--caption-lit`). |
| `caption.unlit` | Words not yet spoken (`--caption-unlit`). |

Rules for new vignettes and models:

- Use `PALETTE.<role>` only, never raw hex. `PALETTE` holds the palette roles, `bg` (the canvas), and `fog`.
  If a scene needs a mood that no role gives, add a role to `look.json` and use it.
- The sample still has raw hex in five vignettes: the `fog` and `top` values that `watch`, `metr`, `o3`,
  `reward`, and `monitor` pass to `useStage()`, plus the white glints in `reward-core` and `thought-graph`. They
  match no role, so they stay. `lint.py` warns on them. Do not copy them.
- A model prop that takes a colour holds the value that the vignette passes, such as `PALETTE.accent`.

## Motion grammar

Neon3d moves like a slow camera in a dark set. The camera drifts for the whole vignette. Objects arrive on
spoken words. The seams between vignettes carry the energy.

**Transitions.** Set each one in the vignette's `in` field. `theme/Seams.tsx` (`transitionAt` and `FlyCamera`) and `kit/bloom.tsx` draw all three.

| Kind | Character | When to use | Build rule |
|---|---|---|---|
| `cut` | Hard cut on the anchor word. | The default. A new idea that needs no link to the last one. | The voice must have a short quiet window just before the anchor. |
| `fly` | The camera turns to the previous vignette's portal object and dives into it until its colour fills the frame. The new vignette pulls back out of the same colour. | One idea leads into the next: a screen, a door, a core that the story enters. | The previous vignette must set the portal and export `PORTAL_COLOR`. `dur` has a ceiling relative to the previous vignette. |
| `flash` | A short capped white flash with time-seeded glitch slices and a colour split. | A twist, a reveal, a shock. Use it sparingly. | A cap on flashes per second, per WCAG 2.3.1. The shader caps flash brightness. |

**Camera moves.** Every sample vignette moves its camera. Pick one move per vignette.

- `dolly(camera, t, { from, to, look })` is a slow push-in or drift from one pose to another, with eased
  ends. Use it to approach the hero or to reveal it. A `curve` of `"out"` starts fast and settles.
- `orbit(camera, t, { center, radius, height, speed })` circles the subject at a steady rate. Use it for a
  system, a graph, or a group of screens that reads better from several sides. A negative `speed` turns the
  other way.

**Entry patterns.**

- `pop(t, start)` scales an object in with a small overshoot and a settle. Drive `group.scale` with it and
  start it on a beat from `clock.beat(name)`. Stagger several objects by a small step.
- `LABEL` types a label character by character with a blinking caret, through `typed()`. Set its `start` to
  the beat of the word it names.
- `trail(points)` sends a glowing head along a dim path. It loops by default. `update(t, x)` places the
  head at a fraction of the path, so a beat can drive it. Use it for a route, a solution, or a shortcut.
- `pixels()` lifts glowing cubes from a point and fades them as they rise. Use it for reward, energy, or
  data leaking out.
- `ease` and `progress` shape any other value over a window of local time.

**Sound.** Transitions between vignettes have no sound effects. The seam into the end card uses the same blur
push and sound cue as every scene cut. `add-sfx.py` ignores ledger cues for neon3d.

## Composition

- **One hero.** Each vignette has one main object, returned as `hero`. It takes the largest area and the
  brightest glow. Supporting props sit lower, smaller, or further back in the fog.
- **Centre the hero in the open band.** In 9:16 the open band runs from below the top watermark to above the
  caption band. Fill most of it with the hero. Frame the hero with the camera, not by moving the model: change
  `from`, `to`, `radius`, or the field of view until it fills the band.
- **Labels.** One short label per vignette. `Stage.tsx` centres it and places it near the top of the frame
  by default, above the hero. Keep that default unless the hero needs the space.
- **Ground the hero.** Put a `halo()` under it in its own colour, so it does not float on the dark floor.
- **Use colour for meaning.** Give the hero one role colour, and use `good`, `bad`, or `highlight` only on the
  part that carries that meaning.
- **Scale to content.** A vignette with several items, such as screens or nodes, should spread them across
  the band and pull the camera back, not shrink each item until it is hard to read.
- **Clear zones.** Keep the hero and labels clear of the caption band, the watermarks, and the frame edge.
  No check measures a 3D hero, so snapshot it. The zones are in [Contracts](#contracts).

### 16:9 layout

`new-project.py ... --theme neon3d --format 16x9` copies `themes/neon3d/16x9/src/theme/` over the theme: `layout.css` and a
`Captions.tsx` that draws plain subtitles. Read [style.md §10](../style.md#10-formats) first.

- The kit reads the frame from the manifest in `kit/frame.ts` and exposes it as `W` and `H`.
- Cameras keep their vertical field of view and gain width, so a pose built for 9:16 shows more of the scene
  at the sides. Move the camera closer or narrow the field of view when the subject looks small.
- The label centres on `W / 2`, and its default height scales with `H`.
- Subtitles replace the captions: one plain white line on a dark box at the bottom, with no word lighting.
  Keep subjects and overlays inside the 16:9 safe zone, above the subtitle line.
- Write overlay positions from `W` and `H` when a vignette must work in both formats.
- Watermarks sit in the corners and the end card is centred.

## Vignette contract

A vignette is a React component that draws inside the `<ThreeCanvas>` of `theme/Stage.tsx`. `Stage.tsx` picks the
vignette on screen from the manifest `theme.vignettes` rows, mounts `VIGNETTES[id]`, and gives it a clock.
Each file `src/vignettes/<id>.tsx` exports:

| Export | Required | Meaning |
|---|---|---|
| `Vignette` | yes | A `FC<{id: string}>` that returns the models and props of the vignette. |
| `LABEL` | no | `{text, start, glow}`: the typed line. `start` is a beat name from `vignettes.json`, or seconds from the vignette start. |
| `PORTAL_COLOR` | before a fly | The color that a fly into the next vignette fills the frame with. A vignette that the next vignette flies out of must export it. |

`src/vignettes/index.ts` holds one import and one row in `MODULES` for each vignette id. A new vignette adds both,
and `Stage.tsx` throws an error that names the id when a row is missing.

Inside `Vignette`, call these hooks from `theme/kit/`:

| Hook | Gives |
|---|---|
| `useVignetteClock()` | `t`, the seconds since the vignette start; `beat(name)`, the seconds from the vignette start to a beat of `vignettes.json`; `cue(name)`, the same for a cue name of the manifest |
| `useCamera(fov)` | The shared camera. Set its pose on every frame with `dolly()` or `orbit()` |
| `useStage(options)` | The sky, fog, floor, and grid. Draw it with `<primitive object={stage} />` |
| `useContext(PortalContext)` | A ref that a model sets to the object a fly dives into |

The vignette must be a pure function of `clock.t`. It must not keep state between frames, because the renderer
seeks backward and forward, and `tests/render-smoke.sh` seeks one canvas through frames A, B, C, B, A to prove it.
`build.py` rejects any vignette or kit file that contains these words, even in a comment: `random`, `Date`,
`performance`, `requestAnimationFrame`, `setAnimationLoop`, `setTimeout`, `setInterval`, `Clock`, `Timer`, `getDelta`,
`GlitchPass`, `FilmPass`, `fetch`, `XMLHttpRequest`, `WebSocket`, and network URLs. Use `rand(seed)` for seeded
randomness. `lint.py` rejects nondeterministic APIs and literal cue names that the manifest lacks.

## Kit

`src/theme/kit/` holds the code that every vignette imports. The source files are the reference for every
option. Signatures and defaults are in [Contracts](#contracts).

| File | Members |
|---|---|
| `look.ts` | `PALETTE` (roles from `look.json`), `stage({ fog })` and `useStage()`, `neon(color)` toon material with rim light, `glow(color, intensity)` for bloom, `halo(color)`, `canvasTexture`, `useModel()` |
| `glb.ts` | `useGlb`, `loadGlb`, `validateClip`, `cloneGlb`, `clipPose`, `useRenderHold`; see [Models](#models) |
| `motion.ts` | `clamp01`, `lerp`, `ease`, `progress`, `pop`, `rand`, `dolly`, `orbit`, `pixels`, `trail`, `typed` |
| `frame.ts` | `W` and `H`, `useVignetteClock`, `useCamera`, `PortalContext` |
| `bloom.tsx` | `Post`, the bloom and the screen effects of a transition |

The kit ships no characters or objects. The sample project's models in `src/vignettes/models/` show the theme's
construction style. Do not copy a channel's mascot.

## Models

The kit holds the look and the stage. Every character and object the script needs is a model:
an original component the agent builds once, or reuses from the channel library. Build and reuse
models with the `model-builder` sub-agent, or follow `agents/model-builder.md` yourself on hosts
without sub-agents.

A model is one file, `src/vignettes/models/<name>.tsx`, where `<name>` is kebab-case and is not a vignette id. It
exports two things:

- `make<Name>(options)`: a plain function that builds the Three.js objects once and returns `{group, update, ...}`.
  `update(t)` poses the model for local time `t` and depends on `t` only.
- `<Name>`: a component that holds the model for the life of the vignette and poses it on every frame:

```tsx
// src/vignettes/models/ship-name.tsx
export const ShipName: FC<ShipNameProps> = ({seed = 1, color, at, popAt, position, portalRef}) => {
  const clock = useVignetteClock();
  const model = useModel(() => makeShipName({color, seed}), [color, seed]);
  model.update(clock.t);
  const start = at ? clock.cue(at) : popAt;
  if (start !== undefined) {
    model.group.scale.setScalar(Math.max(0.0001, pop(clock.t, start)));
  }
  if (portalRef) {
    portalRef.current = model.screen;
  }
  return <primitive object={model.group} {...(position ? {position} : {})} />;
};
```

- Every model takes `seed`, `position`, and, when it can enter or serve as a portal, `at` (a cue name of the manifest;
  it wins over `popAt`), `popAt` (seconds from the vignette start), and `portalRef`. A vignette that flies into the next
  one passes its portal ref to the model that holds the portal object.
- A model takes everything from the kit and `three`. `useModel` frees the geometry, materials, and textures when the
  vignette unmounts.
- `build.py` scans `src/vignettes/` with the same banned-API check as the kit.
- GLB route: call `useGlb(url, vignetteId, clipName)`. A project path such as `models/ship.glb` is relative to
  `assets/`. The load waits behind `delayRender()`, and a failed load stops the render with the model and the vignette in
  the message. The result is already a copy that the caller owns, so use `gltf.scene` for one instance and do not clone
  it. Call `cloneGlb(gltf)` only when a model needs more instances. `useGlb` frees `gltf.scene` and the other scenes of the
  result when the component unmounts, but it does not free an extra clone. Call `disposeGlbClone(root)` for each extra
  clone in a cleanup. Pose a clip with `clipPose(root, gltf, "Walk")`, and call
  `pose(t)` on every frame. `validateClip` throws a clear error for a clip name that the GLB lacks. `build.py` rejects
  GLBs that use Draco, meshopt, or KTX2.
- The channel library is `<channel>/library/<theme>/<name>/`. Copy a library model into `src/vignettes/models/`;
  never import from the library.
- Build materials with `neon`, `glow`, and `halo` so the model belongs to the theme.

The sample models and their props:

| Model | Props besides `seed` and `position` |
|---|---|
| `AgentBot` | `size`, `color`, `eyeColor`, `at`, `popAt`, `hop`, `look`, `squint`, `cheer`, `hover`, `portalRef` (the visor) |
| `HoloPanel` | `width`, `height`, `title`, `lines`, `color`, `stamp`, `lit`, `at`, `popAt`, `shift`, `rotation`, `portalRef` (the screen) |
| `MazeBoard` | `cells`, `cell`, `color`, `exitColor`, `alarm`, `model`, `portalRef` |
| `RewardCore` | `size`, `color`, `beamColor`, `power`, `at`, `popAt`, `portalRef` |
| `ServerTower` | `units`, `color`, `ledColor`, `alertColor`, `alert`, `rotation` |
| `ThoughtGraph` | `size`, `nodes`, `color`, `accent`, `lit` |

## Contracts

These values are enforced by code or a check, or the agent must pass them exactly. Everything else in this
guide is guidance.

| Value | Meaning | Enforced by |
|---|---|---|
| Frame 1080 x 1920 for `9x16`, 1920 x 1080 for `16x9` | Composition, canvas, and CSS size. | `build.py` `FORMATS`; `src/Root.tsx`; `theme.css`; `16x9/src/theme/layout.css`; `kit/frame.ts`; `neon3d-build-test.py` `test_page_is_1920x1080_with_plain_subtitles` |
| Frame margin 24 px | Hero and typed-label rectangles stay at least this far from each frame edge. | No automated check in a Remotion project. Snapshot the hero. |
| 9:16 caption band: `.kc` at `bottom: 684px`, `left: 120px`, `right: 300px`, one line of at most 22 characters, so the caption stays above y 1248 and inside x 120 to 780 | Hero and labels must not intersect the `#kara .kc` caption rectangle. | `theme.css` `.kc`; `karaoke.py` neon3d settings; no check measures the 3D hero |
| 9:16 watermarks `#watermark-top` and `#watermark-bottom` | Hero and labels must not intersect them. | `theme.css`; no check measures the 3D hero |
| 9:16 safe zone: from 288 to 1248 px down and 120 to 888 px across, narrowing to 780 px below 840 px where TikTok's action rail widens | Every word and key item stays inside it; outside it goes only texture or decoration. | `npm run check`, safe-zone error, for DOM text |
| 16:9 safe zone x 160 to 1760, y 80 to 900 | Subjects and overlays stay inside it. | style.md section 10; no automated check |
| 16:9 subtitle line y 960 to 1024 | One plain white line on a dark box, at most 56 characters, no word lighting. | `16x9/src/theme/layout.css` `.kc` and `.kin`; `karaoke.py` `SUBTITLES`; style.md §10 |
| Type floors: body line 44 to 46 px / 600; time, number, or key label 62 px / 800; nothing below 40 px | Captions are 50 px / 800 in 9:16 and subtitles 44 px / 600 in 16:9. | style.md §3; `theme.css` `.kin` and `.nv-text`; `16x9/src/theme/layout.css` `.kin`; `lint.py` `MIN_FONT` warns; `npm run check` checks rendered text size |
| `id` matches `[a-z0-9][a-z0-9_-]*`, unique, with `src/vignettes/<id>.tsx` and a `MODULES` row | Vignette id and component. | `build.py` `resolve_vignettes`; `theme/Stage.tsx` throws for a missing component; `test_missing_module` |
| First vignette has no `anchor` and starts at 0 | | `build.py` `resolve_vignettes` |
| Anchors strictly increase and resolve before the voice ends | | `build.py`; `test_anchors_not_increasing`, `test_anchor_at_or_after_voice_end` |
| Each beat falls inside its own vignette | | `build.py` `check_vignettes` |
| `in.kind`: `cut`, `fly`, or `flash`; default `cut` | | `build.py` `NEON_KINDS` |
| `in.dur`: 0.2 to 2.0 s; default 0.9 for `fly`, 0.3 otherwise | | `build.py` `resolve_vignettes`, `FLY_DUR` |
| `cut`: a 20 ms window below -45 dBFS in the 0.4 s before the anchor | | `build.py` `quiet_windows`, `check_vignettes`; `test_cut_without_quiet` |
| `fly`: the previous vignette sets the portal and exports `PORTAL_COLOR`; `dur` at most 60% of the previous vignette | | `build.py` `check_vignettes`; `theme/Seams.tsx` `transitionAt`; `test_fly_without_portal` |
| `flash`: at most 3 in any 1 s | WCAG 2.3.1. The screen effect caps the flash brightness at 0.6. | `build.py` `check_vignettes`; `kit/bloom.tsx` `FLASH_CAP`; `test_more_than_three_flashes_per_second` |
| End card starts at the later of last vignette start + 2.5 s and last spoken syllable + 0.3 s | | `build.py` |
| `Vignette` export is a `FC<{id: string}>` | Stage throws an error that names the id otherwise. | `theme/Stage.tsx` `World`; `src/vignettes/index.ts` |
| Banned words in vignette, model, and kit files | The list in [Vignette contract](#vignette-contract). | `build.py` `NEON_BANNED`; `test_banned_api`, `test_banned_api_in_model_module`, `test_banned_api_in_remotion_vignette` |
| GLB without Draco, meshopt, or KTX2 | | `build.py` `GLB_UNSUPPORTED`; `test_compressed_glb` |
| Same frame, same pixels | Frames 3 fixed times forward and in reverse, and one canvas across a transition. | `tests/render-smoke.sh neon3d <format>` |
| `look.json` colour: `#RRGGBB` or the name of a role that holds `#RRGGBB` | `sky` and `floor` also accept `null`; `grid` and `ground` are booleans. | `scripts/look.py` `SPEC`; `test_rejects_bad_look_colour`, `test_missing_look_json` |
| Bloom `luminanceThreshold` 0.9, `intensity` 1.6 | Only colours brighter than the threshold bloom. | `kit/bloom.tsx` `Post` |
| `useCamera(fov = 40)` | Perspective camera with the frame's aspect. | `kit/frame.ts` |
| `stage({ fog = PALETTE.fog, top = background.sky, bottom = PALETTE.bg, near = 10, far = 36, ground, grid })` | `ground` and `grid` default to `look.json`. | `kit/look.ts` |
| `neon(color = PALETTE.primary, { low, high, rim, bottom = 0, top = 2, rimGain = 1.6, rimPower = 2.4, glow = 0 })` | `bottom` and `top` are the height range of the gradient. | `kit/look.ts` |
| `glow(color = PALETTE.accent, intensity = 2.2, { fog = true, opacity = 1 })` | | `kit/look.ts` |
| `halo(color = PALETTE.primary, radius = 1.4, intensity = 1.2)` | | `kit/look.ts` |
| `dolly(camera, t, { from, to, look = [0, 1, 0], lookFrom, start = 0, dur = 4, curve = "inOut" })` | | `kit/motion.ts` |
| `orbit(camera, t, { center = [0, 1, 0], radius = 8, height = 3, angle = 0, speed = 0.15, look })` | `speed` in radians per second. | `kit/motion.ts` |
| `ease(x, kind = "inOut")`, kinds `linear`, `in`, `out`, `inOut`, `back`; `progress(t, start, dur)` | | `kit/motion.ts` |
| `pop(t, start = 0, dur = 0.55)` | | `kit/motion.ts` |
| `rand(seed = 1)` | Returns a seeded generator. | `kit/motion.ts` |
| `pixels({ color = PALETTE.accent, count = 24, origin, spread = 0.6, height = 2.2, size = 0.07, speed = 0.35, seed = 7 })` | Returns `{ object, update }`. | `kit/motion.ts` |
| `trail(points, { color = PALETTE.accent, radius = 0.05, length = 0.25, speed = 0.3, dim = 0.22, closed = false, segments = 160 })` | Returns `{ object, curve, update }`. | `kit/motion.ts` |
| `typed(text, t, { start = 0, cps = 18, caret = true })` | Returns `{ text, visible, caret }`. The label sits at x = W / 2 and y = H * 5 / 32, which is 300 in 9:16. | `kit/motion.ts`; `theme/Stage.tsx` `Label` |
| `clipPose(root, gltf, clipName, { speed = 1, phase = 0, loop = true })` | Returns `{ mixer, clip, pose }`. | `kit/glb.ts` |
| `useGlb(url, vignette, clip?)` | A copy of the loaded GLB that the caller owns; the load waits behind `delayRender()`. | `kit/glb.ts`; `tests/glb-test.mjs` |

## Checks

From a scene-flow source checkout, run these:

```bash
python3 tests/guide-style-check.py skills/scene-flow/references/themes/neon3d.md
bash tests/render-smoke.sh neon3d 9x16
bash tests/render-smoke.sh neon3d 16x9
python3 tests/neon3d-build-test.py
node tests/glb-test.mjs
```

`render-smoke.sh` scaffolds a project, type-checks, lints, renders 3 fixed frames forward and in reverse, seeks one
canvas through frames A, B, C, B, A across a fly, and runs `check.mjs`. Image quality and timing against the voice still
need a contact sheet and a human viewer. In a project, snapshot a vignette at its midpoint and at both sides of each
transition:

```bash
node scripts/snapshot.mjs --at "<t1>,<t2>" -o snapshots/neon3d
```

Render with the CPU backend by default, or with a local GPU when the machine has one:

```bash
npx remotion render main renders/<name>.mp4
SF_GL=vulkan npx remotion render main renders/<name>.mp4
```

Pixels can differ between backends, so compare frames only within one backend.
