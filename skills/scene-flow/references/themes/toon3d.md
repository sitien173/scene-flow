# Toon3d theme

Toon3d is one cartoon 3D world with ink outlines, flat toon shading, and a light paper background. The
camera flies between setups in that world, the time of day changes between day, dusk, and night, and
callout pills with a leader line point at objects. Each vignette is one idea from the script. It starts
on a spoken word and ends where the next vignette starts. Select it with `--theme toon3d` when creating
a project.

## Create and build a project

Create the project from the skill directory. Pass a recording with `--voice` to prepare it during
project creation.

```bash
python3 "<skill>/scripts/new-project.py" "<folder>" --name "Tên video" --voice "<recording>" --theme toon3d
cd "<folder>"
```

The project root gets `vignettes.json`, `look.json`, a `vignettes/` folder with one module per
vignette and four sample models, and a sample `SCRIPT.md` about how a fridge moves heat. Replace the
sample script, vignettes, models, and anchors with your own. Run the normal alignment steps to create
`syl-times.json`, then build with `bash scripts/make.sh`. Before `plan-beats.py`, set `SCENES` in
`scripts/plan-beats.py` to cover every sentence of `SCRIPT.md`.

```bash
python scripts/asr.py small
python scripts/plan-beats.py
python scripts/align-asr.py
python scripts/syl-times.py
python scripts/fix-syl.py
bash scripts/make.sh
```

`scripts/build.py` validates `vignettes.json`, resolves every anchor and beat against `syl-times.json`,
and prints the `toon3d vignette table:` with each id, transition, anchor, start, and end. Fix any
reported error before previewing. Do not run `scripts/build.py` alone; it does not add captions.

## `vignettes.json` structure

The root object has an optional `light` and one `vignettes` list. Vignettes play in list order.

| Field | Rule |
|---|---|
| `light` | Root field. The time of day at the start: `day`, `dusk`, or `night`. Default `day`. |
| `id` | Lowercase letters, digits, `-` or `_`. The module is `vignettes/<id>.js`. Ids are unique. |
| `anchor` | `{ "sentence": n, "word": "..." }`. The vignette starts when that word is spoken. The first vignette has no anchor and starts at 0. |
| `beats` | Optional object of name to anchor. Each beat must fall inside its own vignette. The module reads it with `kit.beat(name)`. |
| `in` | The transition into this vignette; see [Transitions](#transitions). The first vignette may only use `{ "kind": "move", "open": true }`. |
| `sfx` | Optional list of `{ "beat": "<beat name of this row>", "sound": "pop" \| "laser" \| "click" }`. See [Sound](#sound). |

The last vignette ends when the end card starts. The end card waits for the last spoken syllable in
`syl-times.json`, so it never covers the narration. [Contracts](#contracts) gives the exact rule.

## Shared worlds

Several vignettes can share one world. A world is a factory that builds the set once per page:

```js
const world = await kit.world("kitchen", kitchenWorld);
```

`kit.world(key, factory)` runs `factory(kit)` once and returns the same `{ scene, update?(time) }` to
every vignette that asks for `key`. A factory may also return a `THREE.Scene` alone. A world's
`update(time)` gets the film time. Put objects only one vignette shows into `kit.group`; the stage shows
that group only while its vignette is on screen or in a flight from or to it. Shared objects go into the
world. Export the world factory from one module and import it in the others, as the sample's `food.js`
imports `kitchenWorld` from `open.js`.

## Vignette modules

```js
// vignettes/<id>.js
export async function build(kit) {
  const world = await kit.world("kitchen", kitchenWorld);
  const camera = kit.camera({ pos: [0, 3, 9], look: [0, 1.5, 0], fov: 32 });
  return {
    scene: world.scene,
    camera,
    update(t) { /* set everything from t, the local vignette time in seconds */ },
    hero,          // Object3D or array; the stage's heroRects() reads it for overlap checks
  };
}
```

- The camera pose after `update(0)` is the start pose a `move` flies to.
- `update(t)` depends only on `t` and is safe under out-of-order seeks.
- Lighting comes from `vignettes.json`; the stage applies it every frame. Do not set the time of day in a module.
- `build.py` rejects `random`, `Date`, `performance`, `requestAnimationFrame`, `setAnimationLoop`,
  `setTimeout`, `setInterval`, `Clock`, `Timer`, `getDelta`, `GlitchPass`, `FilmPass`, `fetch`,
  `XMLHttpRequest`, `WebSocket`, and `http`, `https`, or `ws` URLs in vignettes, models, and
  `assets/toon3d/`, comments included. Use `kit.hash(n)` or `kit.rand(seed)` for variation.

## Look

Toon3d looks like a cartoon model village on a clear afternoon. Everything is matte, flat-shaded, outlined in
dark ink, and printed on soft paper.

- **Shapes.** Low-poly and boxy, rounded only where the subject needs it. Build every material with
  `kit.toon(color)`: flat colour, no shine, no metal, and three flat light bands for shade, mid tone, and lit.
- **Outline.** `kit.ink(group)` draws a dark outline in `palette.outline` that keeps the same screen width at
  any distance. Call it once per model so every mesh gets the outline and casts shadows.
- **Depth.** A real perspective world. The sun of `kit.lightRig()` comes from the upper left, so shadows fall
  down and to the right. Shadows read lilac from `palette.shade`, never grey or black.
- **Surface.** `kit.paperTexture(repeat)` gives soft, low-frequency mottling with no per-pixel grain. The
  ground, the setting, and the pass-through surface all carry it.
- **Density.** One hero object per vignette, set in a lived-in neighbourhood. Overlays are sparse: one callout
  pill at a time, and a card or a big word only where the narration lands a point.
- **Type character.** Be Vietnam Pro at its heaviest weight. The kit sets callouts, card titles, big text, and
  labels in capitals. Big text `.tv-big` is yellow `--highlight` inside a thick `--outline` stroke, like a
  sticker. A label `.tv-label` is `--ink` with a white stroke. Captions carry a white outline and a soft white
  glow, so they read over sky, walls, and grass alike.
- **Time of day.** `day`, `dusk`, and `night` tint every light in the scene. Windows made with
  `kit.windowMaterial` glow flat at dusk and night, and the sky dome follows the preset sky.

The overlay classes in `theme.css` carry the 2D look:

| Class | Look |
|---|---|
| `.tv-pill`, `.tv-line`, `.tv-dot` | White `--pill` capsule with a dark `--outline` border and a soft drop shadow; a dark leader line; a dark dot ringed in white on the anchor. |
| `.tv-card`, `.tv-card-h`, `.tv-card-b` | Light grey `--card` panel with square corners and a soft shadow; a green `--good` title bar with white text; a centred `--ink` body. |
| `.tv-big` | Yellow sticker text, centred on its point. |
| `.tv-label` | Ink text with a white stroke, centred on its point. |
| `.tv-mark`, `.tv-x`, `.tv-check` | A round-capped stroke over a dark ink stroke: red `--accent` for the X, green `--good` for the check. |
| `.tv-sweep` | A soft yellow ray, blended as light over the frame. |
| `.kc`, `.kin`, `.kw`, `.kb` | The caption line and its words. |
| `.watermark`, `#ec-logo`, `#ec-brand`, `#ec-slogan` | Corner watermarks and the end card, in `--ink`. |

### Colours: `look.json`

`look.json` in the project root sets every colour. Change the look there. Do not change `theme.css`,
`assets/toon3d/kit/look.js`, or the colours in a sample vignette.

At build time `build.py` writes the file into the page as `window.SF_LOOK`. The kit builds `PALETTE` and
the light presets from it. `build.py` also writes each colour as a CSS token for `theme.css`: `--<role>` for
a palette role, `--bg-<key>` for a background colour, and `--caption-<key>` for a caption colour.
`scripts/look.py` checks every value on each build. A colour is `#RRGGBB`, or the name of another palette role
whose value is `#RRGGBB`. A bad value stops the build and the message names the key. The template's
`look.json` holds the default values.

| `look.json` key | Default | Drives |
|---|---|---|
| `palette.paper` | Light warm grey | `PALETTE.paper`, for paper surfaces a vignette builds. The kit does not draw with it. |
| `palette.ground` | Warm grey beige | `PALETTE.ground`, the default `stage()` yard. |
| `palette.grass` | Fresh green | `PALETTE.grass`, the lawn of the setting. |
| `palette.wall` | Peach | `PALETTE.wall`, walls, the default `toon()` colour, and the default pass-through surface. |
| `palette.shade` | Lilac | `PALETTE.shade`, the shadow tint. |
| `palette.ink` | Near black | `PALETTE.ink`, `--ink`: card body, labels, watermarks, and the end card. |
| `palette.outline` | Near black | `PALETTE.outline`, `--outline`: the `ink()` outline, the pill border, and the big-text stroke. |
| `palette.accent` | Red | `PALETTE.accent`, `--accent`: alerts and the X mark. |
| `palette.highlight` | Yellow | `PALETTE.highlight`, `--highlight`: the big text. |
| `palette.good` | Green | `PALETTE.good`, `--good`: the card title bar and the check mark. |
| `palette.card` | Light grey | `--card`, the card background. |
| `palette.pill` | Near white | `--pill`, the callout pill background and the ring of the dot. |
| `background.sky` | Pale grey green | The day sky and the page background. |
| `background.sky-dusk` | Dusty pink | The dusk sky. |
| `background.sky-night` | Deep navy | The night sky. |
| `background.window` | Pale yellow | Lit windows and string lights at night. |
| `caption.lit` | Near black | A spoken caption word. |
| `caption.unlit` | Mid grey | A caption word not yet spoken. |
| `caption.key` | Red | A spoken keyword from `KEYS`. |

### Setting

`kit.stage()` builds the reference neighbourhood around every world by default: a paper yard inside a low pink
parapet with a cream cap and a gate toward the camera, a lawn, a street with pavements and a dashed centre line
behind the yard, rows of houses with framed windows, power poles with sagging wires, picket fences, trees, and a
sky dome that deepens from the preset sky colour at the horizon to blue overhead. Nothing but the parapet stands within
`yard + clear` units of the origin. Set `yard` so the paper yard covers the set and its apron; the sample's
`open.js`, `squeeze.js`, and `pipe.js` show three yard sizes for three sets. `seed` reshuffles the houses and
trees. House windows are `windowMaterial`s, so they light at dusk and night. `stage({ surroundings: false })`
keeps the bare paper ground of `size`. `kit.surroundings({ yard, clear, seed })` returns the setting as a group,
and `kit.SETTING` holds its sampled colours.

## Motion grammar

The camera is the main actor. It flies between setups in one world, the light changes, and overlays pop in on
spoken words. Every flight starts and ends at rest, so nothing jumps except a hard cut. The stage, the kit, and
`build.py` hold every duration and easing. Pick the kind or function and keep its default length unless a short
vignette needs less.

### Transitions

Each `in` is an object with a `kind`. The stage in `stage.part` plays it from the `vignettes.json` row.

| `in` | Character | Use it when |
|---|---|---|
| `{ "kind": "move" }` in one world | The camera flies from the outgoing vignette's pose at the seam to the incoming vignette's start pose. Speed rises smoothly and peaks a little before the middle. | The next point is about the same place or object. This is the default grammar. |
| `move` with `"ease": "stop"` | The speed peaks late, so the camera decelerates hard onto the new pose. | The flight lands on a subject that needs weight. |
| `move` between worlds | The camera dives into the outgoing world, a near surface sweeps across the lens and covers the frame for a moment, and the camera backs out into the new world. | The story moves to another place. |
| `move` with `occlude` | In one world, the same pass-through surface covers the frame at mid-flight. `true` uses `palette.wall`, or give a `#RRGGBB` colour. Between worlds it only sets the colour. | The flight would pass through a wall, or a step inside one place needs a clear break. |
| `move` with `light` | The time of day changes along the flight. | A change of place and of time in one beat. |
| `{ "kind": "move", "open": true }` | A crane from high above down onto the first pose, with a long slowdown. | Always, on the first vignette, and only there. |
| `{ "kind": "light" }` | A time-of-day change, eased in and out, with no camera move. It needs `to`, `dim`, or both. | The narration names a change of time, or `dim` darkens the scene for a mood. |
| `{ "kind": "cut" }` | A hard cut on the anchor word, with a swoosh. | A sharp turn in the narration where the voice pauses. |

- The pass-through surface is a lit wall slab with a white-framed paper window and an inked edge. It slides
  across the lens under the scene's light; `passSurface()` in `setting.js` builds it.
- The light state carries over: each vignette ramps from the state before its transition to the state after it.
- Moves and light changes play inside the 3D scene and need no silence. A cut needs a quiet gap in the voice.
- Unknown fields, kinds, eases, light names, or out-of-range values stop the build with an
  `invalid transition` error that names the vignette. [Contracts](#contracts) lists the allowed values.

### Camera moves inside a vignette

A pose is `{ pos, look, fov }`. Every function sets the camera from the time passed in, so call it in `update(t)`.

- `kit.fly` flies between two poses with the same speed profile as a `move`. Its `ease` is `inOut`, `stop`,
  `open`, or `drift`, and `arc` lifts the path at mid-flight. Use it for a second setup inside one vignette.
- `kit.drift` is a slow in-shot dolly, crane, truck, or pull-back. Use it to keep a held shot alive.
- `kit.crane` rises or falls by `height` while it looks at `look`.
- `kit.push` pushes in along the line of sight, or pulls back with a negative `amount`.
- `kit.orbit` turns steadily round a centre. Use it to show an object from several sides.
- `kit.setPose` and `kit.blendPose` build custom paths.

### Entry and exit patterns

Time each entry to the beat of the word it shows, with `at: kit.beat(name)`.

- **Callout.** `kit.callout` pops the pill in from a smaller scale with a slight overshoot and a fade. The leader
  line then draws toward the anchor and the dot lands last. The pill holds, then fades out without scaling. A
  later pill ends the one before.
- **Card.** `kit.card` slides in from the top left with a soft ease-out and no overshoot, drifts slowly upward
  while it holds, and exits by shrinking into its anchor.
- **Big text.** `kit.bigText` pops in with an overshoot and cuts out.
- **Label.** `kit.label` cuts in and out with no pop.
- **Mark.** `kit.mark` shrinks an X onto its anchor, or draws the check stroke.
- **Sweep.** `kit.sweep` crosses the frame with a diagonal yellow ray from top left to bottom right. Use it
  rarely, for a reveal.
- **3D pop.** `kit.popIn` scales an object up from nothing with a small overshoot. `kit.popSeq` pops a cluster in
  one after another.
- **Flow.** `kit.beads` runs white energy beads with a soft halo along a path, such as gas in a pipe.
- **Count.** `kit.counter` steps a number from `from` to `to` in the Vietnamese format. Pass it as a card
  `body` or as label `text`.
- **Captions.** Each caption line cuts in and out with no fade. Each word is a grey ghost until it is spoken,
  then turns `caption.lit` and stays lit until the line is replaced. Keywords turn `caption.key`.

## Composition

- **One idea, one hero.** Each vignette shows one idea from the script. Its hero object takes the largest area of
  the frame. Frame it with the camera pose: move the camera closer or narrow `fov` instead of scaling the model.
- **Hierarchy.** The hero comes first, then the callout that names it, then the supporting objects in `kit.group`,
  then the setting. Use big text only for the one word or number the sentence lands on.
- **Vertical bands in 9:16.** The captions own the top band. Callout pills live in a zone just below it. Put the
  hero in the middle and lower part of the frame, so a pill can sit above it with a short leader line.
- **Point, do not place.** Tie overlays to objects through `anchor`. The kit tracks the anchor on screen every
  frame and keeps the pill inside its zone and inside the safe zone. Adjust with `gap` and `dx`; use `place`
  only when the anchored position collides with the hero.
- **Centre text.** `bigText` and `label` centre on the point you give, and their default is the horizontal centre
  of the frame. Write positions as fractions of `kit.W` and `kit.H`, so a vignette works in both formats.
- **Stay in the safe zone.** The kit moves a card, big text, or label that would cross the safe zone back inside
  it, and wraps a long text line at the zone's width. A card is centred unless you give `x`.
- **Let components fit their content.** A pill grows with its text up to a maximum width, then cuts the text with
  an ellipsis, so keep callouts to a few words. A card grows in height with its body, which wraps at line breaks;
  set its `width` to the content.
- **Keep the hero clear.** One pill at a time, and no text over the hero. The stage's `heroRects(time)` returns the
  hero and text rectangles for an overlap check.
- **Compose in one world.** Give vignettes that share a place one world and different camera poses, so a `move`
  flies between them. A camera inside `yard + clear` never meets a tree or a fence.

### 16:9 layout

`new-project.py ... --theme toon3d --format 16x9` copies `themes/toon3d/16x9/layout.css` into `parts/`. `build.py`
adds it after the theme CSS and sets the canvas and the stage renderer to the 16:9 frame. Read
[style.md §10](../style.md#10-formats) first.

- The kit reads the frame from `#root` through `assets/toon3d/kit/frame.js` and exposes it as `kit.W` and `kit.H`.
  Without a page, as in Node tests, it falls back to the 9:16 frame.
- Cameras keep their vertical FOV and gain width, so a pose built for 9:16 shows more of the scene at the sides.
  Move the camera closer or narrow the FOV when the subject looks small.
- `bigText` and `label` centre on `kit.W / 2` by default. Callout pills get a taller zone than in 9:16.
- Keep subjects and overlays inside the 16:9 safe area. Subtitles replace the captions: one plain white line on a
  dark box at the bottom, with no word lighting.
- Write overlay positions from `kit.W` and `kit.H` when a vignette must work in both formats.
- Watermarks sit in the corners and the end card is centred.

## Captions

Captions are one line in the top band in 9:16, lit word by word; see [Look](#look) and
[Motion grammar](#motion-grammar). Keywords turn `caption.key`, red by default, once spoken. Set them per video in
`KEYS` in `scripts/karaoke.py`:

```python
KEYS = ["tủ lạnh", "hơi nóng", "dàn lạnh", "ga lạnh", "máy nén", "dàn nóng", "giảm áp", "lưng tủ"]
```

A multi-word keyword is lit as one unit, like `COMPOUNDS`, and is matched without case or punctuation.
Replace the sample list for each video.

## Kit

Every vignette's `build(kit)` gets the kit. Times are seconds of local vignette time. `kit.frames(n)`
converts frames to seconds. [Contracts](#contracts) lists the defaults of the functions an agent tunes most.

| Group | Members |
|---|---|
| World | `world(key, factory)`, `group`, `beat(name)`, `W`, `H` |
| Look | `PALETTE`, `PRESETS`, `toon(color, { map, emissive })`, `ink(object, { width, color, shadows })`, `windowMaterial(day, lit?)`, `paperTexture(repeat)`, `stage({ ground, size, shadow, color, repeat, direction, surroundings, yard, clear, seed })`, `surroundings({ yard, clear, seed })`, `SETTING`, `lightRig()`, `canvasTexture(w, h, draw)` |
| Camera | `camera({ pos, look, fov })`, `setPose(cam, pose)`, `blendPose(a, b, x, arc)`, `fly(cam, t, { from, to, start, dur, ease, arc })`, `drift(cam, t, { from, to, start, dur })`, `crane(cam, t, { pos, look, height, start, dur })`, `push(cam, t, { pos, look, amount, start, dur })`, `orbit(cam, t, { center, radius, height, angle, speed })` |
| Motion | `clamp01`, `lerp`, `ease(x, "in" \| "out" \| "inOut" \| "linear")`, `flight(x, peak)`, `overshoot(x, { over, at })`, `progress(t, start, dur)`, `frames(n)`, `pop(t, start, dur)`, `hash(n)`, `rand(seed)`, `viNumber(value, decimals)` |
| Effects | `beads(points, { distance, fov, color, glow, start, end, closed, speed, spacing, reverse, onTop })` returns `{ group, update(t) }`; `popIn(object, t, start, { dur })`; `popSeq(objects, t, start, { span, dur })`; `counter({ from, to, start, dur, steps, decimals, prefix, suffix })` returns `value(t)`; `pxToWorld(px, distance, fov)`; `timeOfDay(from, to, x, { fromDim, toDim })` |
| Overlays | `callout`, `card`, `bigText`, `label`, `mark`, `sweep`, `screenOf(anchor, camera)`; see [Markup catalogue](#markup-catalogue) |
| GLB | `loadGlb`, `cloneGlb`, `clipPose`, `validateClip` |

## Markup catalogue

Overlays are 2D HTML in the vignette's layer. Declare them in `build` or `update` with a start time
`at` and a `hold` in seconds; the stage draws them after `update`. An `anchor` is an `Object3D` or
`[x, y, z]`, tracked on screen every frame. The kit sets callout, card title, big text, and label text in capitals.

| Call | Use |
|---|---|
| `callout({ text, anchor, at, hold, gap, place, dx })` | Names an object: a pill with a leader line and a dot on the anchor. The pill sits `gap` above the anchor, moved sideways by `dx`, or at `place`, and stays inside the pill zone. |
| `card({ title, body, at, hold, anchor, x, y, width })` | A titled panel for a short fact. `body` may be a function of local time, such as a `counter`. On exit the card shrinks into `anchor`, or into its top left corner without one. |
| `bigText({ text, at, hold, x, y, size })` | The one word or number the sentence lands on. `text` may be a function of local time. |
| `label({ text, at, hold, x, y, size, color })` | Plain text for numbers and short words. `color` overrides `--ink`. |
| `mark({ kind: "x" \| "check", anchor, at, hold, size })` | An X or a check on an anchor. |
| `sweep({ at, dur })` | A diagonal sun sweep across the frame. |

Keep text at or above the style.md §3 floors. The kit defaults meet them; [Contracts](#contracts) lists them.

## Models

The kit holds the look, the camera, and the overlays. Every character and object is a model: an
original module built once, or reused from the channel library. Build and reuse models with the
`model-builder` sub-agent, or follow `agents/model-builder.md` yourself on hosts without sub-agents.
The folder layout, `model.json`, GLB route, and channel library rules are the same as in the
[neon3d guide](neon3d.md#models). The sample models are `kitchen`, `fridge`, `compressor`, and `food`.

```js
// vignettes/fridge/fridge.js
export function fridge(kit, opts = {}) {
  return {
    group,             // root Object3D
    hero,              // Object3D or array, passed into the vignette's hero
    update(t, state),  // depends only on t; safe under out-of-order seeks
  };
}
```

- Build materials with `kit.toon(color)` and call `kit.ink(group)` once, so every mesh gets the outline
  and shadows.
- A model that sets a whole place can be the factory of a shared world; see [Shared worlds](#shared-worlds).
- Toon3d models need no `portal()`.

## Sound

Toon3d uses the sounds the storyboard picked, in `assets/audio`, mixed by `scripts/add-sfx.py`. `build.py` writes the
cues into `ledger.json`. The gains are the constants in `add-sfx.py`.

| Event | Sound | Gain |
|---|---|---|
| Hard `cut` between vignettes | `swoosh` | 0.70 |
| Seam into the end card | `swoosh` | 0.70 |
| `sfx` row with `pop`, such as a callout appearing | `pop` | 0.40 |
| `sfx` row with `laser` | `laser` | 0.55 |
| `sfx` row with `click` | `click` | 0.60 |
| `move` and `light` transitions | none | |

Pops are rationed per style.md §7; [Contracts](#contracts) gives the spacing. `build.py` prints each dropped pop,
for example `sfx: pop at 19.10 dropped, 1.60 s after the last pop`. The reference video uses dings and pops on
each label; the cue set has no ding, so the theme maps labels to rationed pops.

## Contracts

Exact values that code or a check enforces, or that a vignette must pass exactly. Everything above describes intent;
these rows are the numbers behind it.

| Value | Meaning | Enforced by |
|---|---|---|
| 1080 x 1920; 1920 x 1080 with `--format 16x9` | The page, canvas, and stage renderer size; the kit's `kit.W` and `kit.H`. Without a page the kit uses 1080 x 1920. | `theme.css`, `16x9/layout.css`, `build.py` `@@width@@` and `@@height@@`, `kit/frame.js`; `tests/toon3d-build-test.py` checks the 16:9 page |
| 30 fps | `kit.frames(n)` is `n / 30` seconds; the ledger `fps`. | `kit/motion.js` `FPS`, `build.py` ledger |
| Caption band at top: 288 px, height 108 px, left: 192 px and right: 192 px | The 9:16 caption line, inside the safe zone at x 192 to 888. | `theme.css` `.kc` |
| Captions 80 px / 800; one line of 3 to 5 words, at most 15 characters; 0.10 s gap between lines; hard cut; read words stay lit | The 9:16 caption type and grouping. | `theme.css` `.kin`; `karaoke.py` `THEME_SETTINGS["toon3d"]` |
| Subtitles 44 px / 600 at bottom: 56 px, inside left: 160 px and right: 160 px; the line sits at y 960 to 1024 | The 16:9 subtitle line, white on a dark box, no word lighting. | `16x9/layout.css` `.kc` and `.kin`; `karaoke.py` 16x9 path; style.md §10 |
| 9:16 safe zone: from 288 to 1248 px down and 120 to 888 px across, narrowing to 780 px below 840 px where TikTok's action rail widens | Every word and key item stays inside it; outside it goes only texture or decoration. | `npm run check`, `outside_safe_zone`; the hyperframes skill's `references/types/vertical.md`, "The platform's own UI" |
| 16:9 safe area x 160 to 1760, y 80 to 900 | Where subjects and overlays stay in 16:9. | style.md section 10; no automated check, so check it on the contact sheet |
| Pill zone y 471 to 840 in 9:16, y 80 to 860 in 16:9 | The kit clamps each pill centre so the pill stays in this band, clear of the captions or subtitles. | `kit/overlay.js` `ZONE` |
| Pill 120 px high, at most 768 px wide in 9:16 and 1600 px in 16:9; pill text 62 px / 800 | The callout pill box, kept inside the safe zone; longer text ends in an ellipsis. | `kit/overlay.js` `PILL_H`, `MAX_W`, `SAFE`; `theme.css` `.tv-pill` |
| Type floors 104 px / 800 for big text, 62 px / 800 for a key label or number, 44 px / 600 for a body line | style.md §3 floors the theme relies on. Card titles are 62 px, card bodies 56 px. | style.md §3; `theme.css` `.tv-pill`, `.tv-card-h`, `.tv-card-b`; `bigText` and `label` `size` defaults. No check rejects a smaller `size`. |
| `callout({ text, anchor, at = 0, hold = 1.5, gap = 230, place = null, dx = 0 })` | Pill `gap` px above the anchor; `place: { x, y }` fixes the pill centre. | `kit/overlay.js` |
| `card({ title, body = "", at = 0, hold = 2.5, anchor = null, x = null, y = 400, width = 620 })` | Card top left corner and width in px; `x = null` centres the card. | `kit/overlay.js` |
| Safe zone for overlays: the 9:16 safe zone above, or the 16:9 safe area | The kit moves each card, big text, and label inside it, and wraps big text and labels at its width. | `kit/overlay.js` `SAFE`, `fit` |
| `bigText({ text, at = 0, hold = 1.5, x = kit.W / 2, y = 640, size = 104 })`; `label({ text, at = 0, hold = 1.5, x = kit.W / 2, y = 640, size = 62, color = null })` | Text centre and font size in px. | `kit/overlay.js` |
| `mark({ kind = "check", anchor, at = 0, hold = 1.2, size = 150 })`; `sweep({ at = 0, dur = frames(24) })` | Mark size in px; sweep length. | `kit/overlay.js` |
| `fly` `dur = 25 f`, `ease = "inOut"`, `arc = 0`; `drift`, `crane`, `push` `dur = 40 f`; `crane` `height = 3`; `push` `amount = 2`; `orbit` `radius = 8`, `height = 3`, `speed = 0.1`; `camera` `fov` 40 | Camera function defaults. | `kit/camera.js` |
| `ink` `width = 2.5`; `popIn` `dur = 0.3`; `popSeq` `span = 62 f`, `dur = 0.3`; `stage` `yard = 6`, `clear = 6`, `seed = 7`, `size = 80` | Look and effect defaults; ink width is in output pixels. | `kit/look.js`, `kit/fx.js` |
| `in.kind`: `cut`, `move`, `light`; `ease`: `inOut`, `stop`; `light`, `to`, root `light`: `day`, `dusk`, `night`; `occlude`: `true`, `false`, or `#RRGGBB` | The allowed transition values. Unknown fields stop the build. | `build.py` `toon_transition`, `resolve_vignettes`; `tests/toon3d-build-test.py` |
| First vignette: no `anchor`, `in` exactly `{ "kind": "move", "open": true }`; `open` only there | The opening crane. | `build.py` `resolve_vignettes`, `toon_transition`; `tests/toon3d-build-test.py` |
| `move` `dur` 0.43 to 1.37 s, default 25 frames; `open` `dur` 1.0 to 3.0 s, default 76 frames; `light` `dur` 0.27 to 1.2 s, default 0.6 s; `dim` 0.3 to 1.0 | Transition ranges and defaults. A default crane shortens to 60% of a short first vignette, but not below 1.0 s. | `build.py` `TOON_KINDS`, `TOON_OPEN`, `check_vignettes`; `tests/toon3d-build-test.py` |
| A `move` or `light` at most 60% of its own vignette | Longer stops the build with `transition too long`. | `build.py` `check_vignettes`; `tests/toon3d-build-test.py` |
| A `cut` needs a 20 ms window below -45 dBFS in the 0.4 s before its anchor | Otherwise `cut outside silence`. | `build.py` `quiet_windows`, `check_vignettes` |
| `id` matches `[a-z0-9][a-z0-9_-]*`, unique, with `vignettes/<id>.js`; beats inside their vignette; anchors strictly increasing and before the voice ends | Row rules. | `build.py` `resolve_vignettes`, `check_vignettes`; `tests/toon3d-build-test.py` |
| `sfx` `sound`: `pop`, `laser`, `click`; `beat` a beat of the same row | Allowed row sounds. | `build.py` `CLEANUI_SOUNDS`; `tests/toon3d-build-test.py` |
| Pops at least 3.0 s apart and none within 0.5 s of a swoosh or the end card | Pop rationing; dropped pops are printed. | `build.py` `POP_GAP`, `toon_cues`; `tests/toon3d-build-test.py` |
| End card at the later of 2.5 s after the last vignette starts and 0.3 s after the last spoken syllable | When the last vignette ends. | `build.py` |
| `look.json` colours: `#RRGGBB` or the name of a palette role that holds `#RRGGBB` | Every key in [Colours](#colours-lookjson). | `scripts/look.py`; `tests/toon3d-build-test.py` |

## Checks

Build with `bash scripts/make.sh` and read the printed toon3d vignette table and any dropped pops.
From a scene-flow source checkout, `python3 tests/toon3d-build-test.py` covers the build rules.
Image quality and timing against the voice need a contact sheet and a human viewer:

```bash
npx --yes hyperframes@0.9.84 snapshot --at "<t1>,<t2>" --no-end --timeout 170000 -o snapshots/toon3d
```

Take snapshots in the middle of each `move` and `light` transition. Check that callouts stay inside the
frame and never overlap the caption band, and that in 16:9 subjects stay inside the safe area. Render with the
hardware GPU and check that the second line of
the render summary says `hardware gpu`:

```bash
npx --yes hyperframes@0.9.84 render "<project>" --browser-gpu --player-ready-timeout 180000 -o out.mp4
```
