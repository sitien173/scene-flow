# Macro3d theme

Macro3d is clean studio CG in the manner of a hardware explainer: polished chrome, dark mirror glass, matte white
plastic and glowing accents, lit by large softboxes in an empty blue-grey studio, with no outlines. The camera
pushes in, pulls back, and passes into macro close-ups of surfaces; captions are short white cards on a dark box;
title cards wipe in with a glowing edge; and a magnifier pops out of an object to type a tiny number. Each vignette
is one idea from the script. It starts on a spoken word and ends where the next vignette starts. Select it with
`--theme macro3d` when creating a project.

## Create and build a project

Create the project from the skill directory. Pass a recording with `--voice` to prepare it during
project creation.

```bash
python3 "<skill>/scripts/new-project.py" "<folder>" --name "Tên video" --voice "<recording>" --theme macro3d
cd "<folder>"
```

The project root gets `vignettes.json`, `look.json`, a `vignettes/` folder with one module per vignette and
four sample models, and a sample `SCRIPT.md` about how a disk drive stores a photo. `assets/audio/` gets the
theme's music bed and its boom. Replace the sample script, vignettes, models, and anchors with your own. Run the
normal alignment steps to create `syl-times.json`, then build with `bash scripts/make.sh`. Before
`plan-beats.py`, set `SCENES` in `scripts/plan-beats.py` to cover every sentence of `SCRIPT.md`.

```bash
python scripts/asr.py small
python scripts/plan-beats.py
python scripts/align-asr.py
bash scripts/make.sh
```

`scripts/build.py` validates `vignettes.json`, resolves every anchor and beat against `syl-times.json`, and
prints the `macro3d vignette table:` with each id, transition, anchor, start, and end. Fix any reported error
before previewing. Do not run `scripts/build.py` alone; it does not add captions.

## `vignettes.json` structure

The root object has one `vignettes` list. Vignettes play in list order.

| Field | Rule |
|---|---|
| `id` | Lowercase letters, digits, `-` or `_`. The module is `vignettes/<id>.js`. Ids are unique. |
| `anchor` | `{ "sentence": n, "word": "..." }`. The vignette starts when that word is spoken. The first vignette has no anchor and starts at 0. |
| `beats` | Optional object of name to anchor. Each beat must fall inside its own vignette. The module reads it with `kit.beat(name)`. |
| `in` | The transition into this vignette; see [Transitions](#transitions). The first vignette opens with `{ "kind": "open" }`, the default, and no other vignette may. |
| `sfx` | Optional list of `{ "beat": "<beat name of this row>", "sound": "boom" \| "pop" \| "click" }`. See [Sound](#sound). |

The last vignette ends when the end card starts. The end card waits for the last spoken syllable in
`syl-times.json`, so it never covers the narration. [Contracts](#contracts) gives the exact rule.

## Shared worlds

Several vignettes can share one world, built once per page:

```js
const world = await kit.world("drive", driveWorld);
```

`kit.world(key, factory)` runs `factory(kit)` once and returns the same `{ scene, update?(time) }` to every
vignette that asks for `key`. A factory may also return a `THREE.Scene` alone. Put objects only one vignette
shows into `kit.group`; shared objects go into the world. Export the world factory from one module and import it
in the others, as the sample's `far.js` imports `driveWorld` from `head.js` and `loop.js` imports
`heroWorld` from `open.js`. When two vignettes on one world set the same object differently, each must set
it fully in its own `update`, so a seek into either one renders the same frame.

## Vignette modules

```js
// vignettes/<id>.js
export async function build(kit) {
  const world = await kit.world("drive", driveWorld);
  const camera = kit.camera({ pos: [0, 2, 9], look: [0, 0.5, 0], fov: 35 });
  return {
    scene: world.scene,
    camera,
    update(t) { /* set everything from t, the local vignette time in seconds */ },
    hero,          // Object3D or array; the stage's heroRects() reads it for overlap checks
    portal,        // optional Object3D: the next vignette's iris opens from it and its zoom flies into it
    blur,          // optional blur(t) in px for the shot itself, such as kit.rackFocus
  };
}
```

- The camera pose after `update(0)` is the pose a same-world `push` flies to.
- `update(t)` depends only on `t` and is safe under out-of-order seeks.
- Frame subjects with `kit.frameDistance(width, height)`, so one module frames the same subject in 9:16 and 16:9.
- Declare overlays once in `build`, never inside `update`.
- `build.py` rejects `random`, `Date`, `performance`, `requestAnimationFrame`, `setAnimationLoop`,
  `setTimeout`, `setInterval`, `Clock`, `Timer`, `getDelta`, `GlitchPass`, `FilmPass`, `fetch`,
  `XMLHttpRequest`, `WebSocket`, and `http`, `https`, or `ws` URLs in vignettes, models, and
  `assets/macro3d/`, comments included. Use `kit.hash(n)` or `kit.rand(seed)` for variation.

## Look

Macro3d looks like a product film shot in a photo studio. Surfaces are physically lit, smooth and clean; form
separates from the background by rim light and reflection, never by an outline.

- **Materials.** `kit.chrome` is polished metal that paints sharp white streaks from the softboxes; `kit.mirror`
  is a dark glass face that turns bright where it catches them; `kit.glass` refracts; `kit.plastic` is matte
  white or grey; `kit.metal` is dark brushed metal; `kit.porcelain` is glossy white; `kit.glow` is an emissive
  accent bright enough to bloom; `kit.beamMaterial` is a soft additive light volume.
- **Light.** The stage builds one studio environment for every reflection: a soft grey room with a top strip, a key
  softbox at camera left and a cool rim strip behind. `kit.lightRig()` adds a soft key from above that casts
  contact shadows and a cool rim light. Shadows are soft; there is no hard drop shadow.
- **Settings.** `kit.stage(kind)`: `studio` is the empty blue-grey gradient of open, close and hero shots, with a
  contact shadow only; `floor` adds a glossy tiled floor for wide shots; `macro` is the pale flat backdrop of
  close-ups; `space` is black.
- **Post.** Bloom on highlights only, through `UnrealBloomPass` in the stage. Neutral tone mapping keeps the
  palette as measured below the highlights. No grain and no vignette. Depth of field is a blur of the whole frame
  on a seam or with `kit.rackFocus`.
- **Density.** One hero object per vignette in an empty set. One overlay at a time: a title card, a label, or the
  magnifier.
- **Type character.** Captions are Montserrat in bold white on a translucent black box. Title cards, labels, and the
  counter are Exo 2: the title keyword in lilac capitals `--keyword`, its line under it in `--label`, the counter
  in pale blue `--counter` with its unit in pink `--unit`.

The overlay classes in `theme.css` carry the 2D look:

| Class | Look |
|---|---|
| `.mv-card`, `.mv-card-key`, `.mv-card-sub` | A dark slate `--label-panel` panel with slightly rounded corners; the keyword in lilac capitals; a smaller line under it. |
| `.mv-label` | The same panel with the keyword in `--label` at the key-label size. |
| `.mv-edge` | The glowing light-blue `--leader` bar that runs along the wipe edge of a card. |
| `.mv-leader`, `.mv-dot` | A thin glowing light-blue leader line and a glowing dot on the anchor. |
| `.mv-lens` | The magnifier rim: a bright metal ring with a glass highlight at its upper left. |
| `.mv-count`, `.mv-unit` | The counter digits, each decimal smaller than the one before, and the unit under them. |
| `.kc`, `.kin` | The caption card. |
| `.watermark`, `#ec-logo`, `#ec-brand`, `#ec-slogan` | Corner watermarks and the end card, in `--ink` on the dark gradient. |

### Colours: `look.json`

`look.json` in the project root sets every colour. Change the look there. Do not change `theme.css`,
`assets/macro3d/kit/look.js`, or the colours in a sample vignette. `build.py` writes the file into the page as
`window.SF_LOOK`, and writes each colour as a CSS token: `--<role>` for a palette role, `--bg-<key>` for a
background colour, and `--caption-<key>` for a caption colour. `scripts/look.py` checks every value on each
build. A colour is `#RRGGBB`, or the name of another palette role whose value is `#RRGGBB`.

| `look.json` key | Default | Drives |
|---|---|---|
| `palette.beam`, `beam-hot`, `beam-deep` | Violet, light violet, deep violet | Light volumes and the growing path of `pathGrow`. |
| `palette.green`, `green-soft`, `scan` | Greens | Glow accents, the node flash of `pathGrow`, and the magnifier scan band. |
| `palette.ping` | Periwinkle | The group flash of `rimFlash`. |
| `palette.dot`, `dot-hot` | Pale blue | The dots of `particleSheet`, and their bright front. |
| `palette.panel` | Light grey | `kit.plastic()` default. |
| `palette.metal` | Near black grey | `kit.metal()` default and the occlusion wipe band. |
| `palette.mirror` | Dark grey | `kit.mirror()` default. |
| `palette.porcelain` | Off white | `kit.porcelain()` default. |
| `palette.label-panel` | Dark slate | The title card and label panel. |
| `palette.keyword` | Lilac | The title card keyword. |
| `palette.unit` | Pink | The counter unit. |
| `palette.label` | Pale grey | Label text and the title card line. |
| `palette.counter` | Pale blue | The counter digits. |
| `palette.leader` | Light blue | The wipe edge, the leader line, and its dot. |
| `palette.ink` | Pale grey | Watermarks and the end card text. |
| `background.top`, `bottom` | Blue grey | The studio gradient. |
| `background.floor` | Grey | The glossy floor tiles. |
| `background.macro` | Pale grey green | The macro backdrop. |
| `background.space` | Black | The space setting. |
| `background.dark-top`, `dark-bottom` | Black, dark slate | The page and the end card gradient. |
| `caption.text` | White | The caption words. |

## Motion grammar

The camera is the main actor and every move is eased: it pushes in and stops, pulls back and slows, rises over a
surface, and passes from one world into the next. The stage, the kit, and `build.py` hold every duration and
easing. Pick the kind or function and keep its default length unless a short vignette needs less.

### Transitions

Each `in` is an object with a `kind`. The kit's `seams.js` turns it into a state for each frame; the stage
draws it. Every transition but the cut plays inside the incoming vignette, from its anchor word.

| `in` | Character | Use it when |
|---|---|---|
| `{ "kind": "open" }` | The film lights up out of black while the camera pulls back onto the first pose and slows. | Always, on the first vignette, and only there. |
| `{ "kind": "push" }` between worlds | The outgoing camera pushes in, then a short dissolve hands over to the new world. | The story moves closer into a part or a surface. |
| `push` in one world | The camera flies from the outgoing pose to the incoming one. `ease`: `inOut`, `stop` for a hard stop, `soft` for soft ends, `long` for a fast start and a long slowdown. | The next point is the same object from another side. |
| `push` with `occlude` | A dark near edge sweeps diagonally across the lens and the new shot is behind it. `true` uses `palette.metal`, or give a `#RRGGBB` colour. | The camera passes an object's edge, or a step needs a clean break without a cut. |
| `{ "kind": "dissolve" }` | A short cross-dissolve, both shots moving. | Two states of the same thing, or a calm change of place. |
| `{ "kind": "iris" }` | A disc opens from the outgoing vignette's `portal`, or the frame centre, with the new shot inside it, until it covers the frame. | The new shot is inside something the old one showed. |
| `{ "kind": "zoom" }` | The camera flies into the outgoing `portal`, one white frame, one dark frame, a hard cut, and the new shot racks into focus. | A jump in scale or to a new subject. It counts as a flash. |
| `{ "kind": "defocus" }` | The outgoing shot tilts up and loses focus, a blurred plate of the new shot holds, then the new shot cuts in sharp. | A soft change of topic. |
| `{ "kind": "blowout" }` | A hard cut onto a near-white frame that clears as the camera pulls back and slows. | A reveal or the return to the hero. It counts as a flash. |
| `{ "kind": "cut" }` | A hard cut on the anchor word. | The voice pauses and the picture should snap, ideally while something moves. |

- The last vignette always fades to black before the end card, the loop close (`fadeOut` in `seams.js`); the end
  card then cuts in on the dark page. Make the last vignette return the hero to its opening pose to close the loop.
- A cut needs a quiet gap in the voice. Every other kind needs none.
- Unknown fields, kinds, eases, or out-of-range values stop the build with an `invalid transition` error that
  names the vignette. [Contracts](#contracts) lists the allowed values.

### Camera moves inside a vignette

A pose is `{ pos, look, fov, roll }`. Every function sets the camera from the time passed in, so call it in
`update(t)`.

- `kit.reveal` pulls back from a close pose to a wide one and slows down, for an establishing reveal.
- `kit.pushStop` pushes in, accelerating, and stops hard on the subject.
- `kit.pushSoft` pushes in with soft ends.
- `kit.pullTilt` pulls back while tilting up, at a steady speed.
- `kit.longPull` leaves a close-up fast and slows for a long time, for a pull far out.
- `kit.drift` keeps a held shot alive with a slow, steady move.
- `kit.move` is the general form, with `ease` `reveal`, `stop`, `soft`, `long`, `steady`, or `inOut`.
- `kit.turntable` turns the hero about its vertical axis, so a glint runs over its chrome on the beat.
- `kit.setPose`, `kit.blendPose` and `kit.frameDistance` build custom paths.

### Entry and exit patterns

Time each entry to the beat of the word it shows, with `at: kit.beat(name)`.

- **Title card.** `kit.title` wipes in from left to right with a glowing edge bar, holds, and wipes out from right
  to left.
- **Label.** `kit.label` wipes in the same way at the key-label size, then draws a leader line to its anchor.
- **Magnifier.** `kit.magnifier` pops a glass lens out of the anchor and up to its place; the leader line draws
  down to the anchor; the counter fades in and types its value one character at a time, each decimal smaller than
  the one before; the unit pops in under it. Inside the lens the picture under the anchor is enlarged, or the view
  of a second camera, and a green scan band can rise across it. On exit the lens flashes and collapses into the
  anchor.
- **Particle layer.** `kit.particleSheet` raises a sheet of glowing dots out of a surface from one edge to the other.
- **State dissolve.** `kit.dissolve(a, b, t, start)` crossfades one state of an object into another.
- **Detail window.** `kit.grow` grows an object from a point, holds it, and folds it back.
- **Growing path.** `kit.pathGrow` grows a glowing line through points; each node flashes green as the line reaches it.
- **Group flash.** `kit.rimFlash` lights a group's rims when the narration names the group.
- **Locator.** `kit.locator` turns a far object into a glowing dot as the camera pulls away.
- **Stack.** `kit.stack` drops copies onto a pile one per beat, for a count.
- **3D pop.** `kit.popIn` scales an object up from nothing with a small overshoot.
- **Rack focus.** `kit.rackFocus(t, at)` as the vignette's `blur` opens a shot out of focus.
- **Captions.** Each card cuts in and out with no fade and no word lighting.

## Composition

- **One idea, one hero.** The hero takes the largest area of the frame in an empty set. Frame it with the camera:
  move closer or narrow `fov` instead of scaling the model.
- **Vertical bands in 9:16.** The caption box sits low and left of centre, above the platform's bottom bar and
  clear of the action rail. Title cards and labels sit above the hero; the magnifier takes the top of the frame
  with its counter under it.
- **Point, do not place.** Tie overlays to objects through `anchor`; the kit tracks the anchor every frame and
  keeps the overlay inside the safe zone. A title card or label keeps its offset from the anchor with `dx` and `dy`.
- **Stay in the safe zone.** The kit moves each card, label, counter and unit back inside the safe zone and shrinks
  a long keyword to fit, never below the type floor.
- **Keep the hero clear.** One overlay at a time, and no text over the hero. The stage's `heroRects(time)`
  returns the hero and text rectangles for an overlap check.

### 16:9 layout

`new-project.py ... --theme macro3d --format 16x9` copies `themes/macro3d/16x9/layout.css` into `parts/`.
`build.py` adds it after the theme CSS and sets the canvas and the stage renderer to the 16:9 frame. Read
[style.md §10](../style.md#10-formats) first.

- The kit reads the frame from `#root` through `assets/macro3d/kit/frame.js` and exposes it as `kit.W` and `kit.H`.
- `kit.frameDistance` frames a subject for the frame's aspect, so a vignette written with it needs no change.
- The magnifier sits beside its anchor and the counter on the other side of the anchor.
- Subtitles replace the caption cards: one plain white line on the same translucent black box at the bottom.
- Watermarks sit in the corners and the end card is centred.

## Captions

Captions are cards of one to four words in Montserrat bold white on a translucent black box, cut in and out with
no fade and no word lighting. `karaoke.py` writes them plain, with no per-word spans; a card holds until the next
one and lingers briefly at the end of a sentence. 16:9 projects get the plain subtitle line instead.

## Kit

Every vignette's `build(kit)` gets the kit. Times are seconds of local vignette time. `kit.frames(n)` converts
frames to seconds. [Contracts](#contracts) lists the defaults of the functions an agent tunes most.

| Group | Members |
|---|---|
| World | `world(key, factory)`, `group`, `beat(name)`, `W`, `H`, `SAFE` |
| Look | `PALETTE`, `BACKGROUND`, `stage(kind, { shadow, floorSize, tiles, size })`, `chrome`, `mirror`, `glass`, `plastic`, `metal`, `porcelain`, `glow(c, intensity, { opacity })`, `beamMaterial(c, opacity)`, `gradient(top, bottom, mid)`, `shade(object)`, `lightRig()`, `canvasTexture(w, h, draw)` |
| Camera | `camera(pose)`, `setPose`, `blendPose`, `move`, `reveal`, `pushStop`, `pushSoft`, `pullTilt`, `longPull`, `drift`, `turntable(object, t, { start, dur, degrees, base })`, `frameDistance(width, height, { fov, fill })` |
| Motion | `clamp01`, `lerp`, `ease`, `flight`, `steady`, `overshoot`, `progress`, `frames`, `pop`, `hash`, `rand`, `viNumber` |
| Effects | `particleSheet`, `dissolve`, `grow`, `pathGrow`, `rimFlash`, `locator`, `stack`, `rackFocus`, `popIn`, `counter`, `pxToWorld`, `haloMap` |
| Overlays | `title`, `label`, `magnifier`, `screenOf(anchor, camera)`; see [Markup catalogue](#markup-catalogue) |
| GLB | `loadGlb`, `cloneGlb`, `clipPose`, `validateClip` |

## Markup catalogue

Overlays are 2D HTML in the vignette's layer, declared once in `build` with a start time `at` and a `hold` in
seconds; the stage draws them after `update`. An `anchor` is an `Object3D` or `[x, y, z]`, tracked on screen
every frame.

| Call | Use |
|---|---|
| `title({ text, sub, anchor, dx, dy, x, y, at, hold, size })` | The keyword that names a part, in capitals, with an optional line under it. With `anchor` the panel follows the object at its `dx`, `dy` offset; without, it sits at `x`, `y`. |
| `label({ text, anchor, dx, dy, at, hold, size, leader })` | A short name or number on the same panel, with a leader line to the anchor. |
| `magnifier({ anchor, at, hold, value, unit, lens, zoom, camera, scan, digits })` | The tiny-number callout. `value` is text or a function of local time such as a `counter`; `lens: { x, y, r }` overrides its place; `camera` fills the lens with a second view; `scan: { at, dur }` runs the scan band. |

Keep text at or above the style.md §3 floors. The kit defaults meet them; [Contracts](#contracts) lists them.

## Models

The kit holds the look, the camera, the transitions and the overlays. Every object is a model: an original module
built once, or reused from the channel library. Build and reuse models with the `model-builder` sub-agent, or
follow `agents/model-builder.md` yourself on hosts without sub-agents. The folder layout, `model.json`, GLB
route, and channel library rules are the same as in the [neon3d guide](neon3d.md#models). The sample models are
`platter`, `arm`, `drive`, and `ssd`.

```js
// vignettes/platter/platter.js
export function platter(kit, opts = {}) {
  return {
    group,             // root Object3D
    update(t, state),  // depends only on t; safe under out-of-order seeks
  };
}
```

- Build materials with the kit's materials and call `kit.shade(group)` once, so every mesh casts and takes shadows.
- Give hard surfaces a chrome or mirror part where they can catch the softboxes; that is where the look comes from.
- A model that sets a whole place can be the factory of a shared world; see [Shared worlds](#shared-worlds).

## Sound

Macro3d ships its own music bed and boom, cut from the reference with the author's rights to redistribute them;
`new-project.py` copies them to `assets/audio/` as `bed.mp3` and `sfx-boom.mp3`, and
`assets/SOURCES.md` records them. `build.py` writes the cues into `ledger.json`; `scripts/add-sfx.py` mixes
them. The reference has one sound effect, a deep boom that lands just before a big move, and no swoosh or pop.

| Event | Sound |
|---|---|
| The opening, an `iris`, the white frame of a `zoom`, a `blowout` | `boom`, a little before the move, rationed |
| `sfx` row with `boom`, `pop`, or `click` | That sound at its beat |
| Cuts, pushes, dissolves, defocus, and the seam into the end card | none |
| Whole film | `bed`, under the voice |

`build.py` prints each dropped boom, for example `sfx: boom at 19.10 dropped, 1.60 s after the last boom`.

## Contracts

Exact values that code or a check enforces, or that a vignette must pass exactly. Everything above describes intent;
these rows are the numbers behind it.

| Value | Meaning | Enforced by |
|---|---|---|
| 1080 x 1920; 1920 x 1080 with `--format 16x9` | The page, canvas, and stage renderer size; `kit.W` and `kit.H`. Without a page the kit uses 1080 x 1920. | `theme.css`, `16x9/layout.css`, `build.py`, `kit/frame.js`; `tests/macro3d-build-test.py` checks the 16:9 page |
| 30 fps | `kit.frames(n)` is `n / 30` seconds; the ledger `fps`. | `kit/motion.js` `FPS`, `build.py` ledger |
| Caption box: top: 1167 px, height 81 px, inside left: 120 px and right: 300 px; padding 12 px, radius 9 px, black at 50 % | The 9:16 caption card: its bottom edge on the 1248 px safe edge, left of centre and clear of the action rail below 840 px. The reference box sits lower, at 1408 to 1488 px down, centred 51 px left of the middle. | `theme.css` `.kc`, `.kin` |
| Captions Montserrat 46 px / 700, white; 1 to 4 words, at most 16 characters; hard cut; no word lighting | The 9:16 caption type and grouping, measured on the reference. | `theme.css` `.kin`; `karaoke.py` `THEME_SETTINGS["macro3d"]`; `tests/macro3d-build-test.py` |
| Subtitles 44 px / 600 at bottom: 56 px, inside left: 160 px and right: 160 px; the line sits at y 960 to 1024 | The 16:9 subtitle line, white on the 50 % black box, no word lighting. | `16x9/layout.css`; `karaoke.py` 16x9 path; style.md §10 |
| 9:16 overlay safe zone x 120 to 888, y 288 to 1150, narrowing to 780 below 840 px; 16:9 x 160 to 1760, y 80 to 900 | The kit moves each card, label, counter and unit inside it. | `kit/overlay.js` `SAFE`, `fit` |
| Title keyword Exo 2 700 at 150 px in 9:16 and 140 px in 16:9, shrunk to fit but not below 104 px; title line 46 px / 600 | The title card type. | `kit/overlay.js` `title`; `theme.css` `.mv-card-key`, `.mv-card-sub` |
| Label 62 px / 700 | The key-label floor of style.md §3. | `kit/overlay.js` `label` |
| Counter digits from 126 px in 9:16 and 112 px in 16:9 down to 62 px for the last decimal; unit 62 px | The magnifier counter; the reference's last decimal is smaller, 57 px, and the floor wins. | `kit/overlay.js` `magnifier`, `setDigits`; `theme.css` `.mv-unit` |
| Lens radius 290 px in 9:16, its top 12 px under the safe top; 320 px in 16:9 beside the anchor | The magnifier's default place. | `kit/overlay.js` `lensGeometry` |
| Title and label wipe: in 10 frames, out 8 frames; leader line 13 frames | P08 timing. | `kit/overlay.js` `WIPE_IN`, `WIPE_OUT` |
| Magnifier: lens pop 6 frames, leader 13, counter fade 7 and one character per 3 frames, unit 5; exit flash 4 and collapse 6; scan band 34 frames | P18 to P20 timing. | `kit/overlay.js` `magnifier` |
| `open` 1.0 to 2.5 s, default 1.5 s, with the light-up over 30 frames; `push` 0.4 to 1.6 s, default 0.8 s, its dissolve 6 frames and its occlusion wipe 7 frames; `dissolve` 0.2 to 0.6 s, default 9 frames; `iris` 0.13 to 0.5 s, default 6 frames; `zoom` 0.27 to 0.8 s, default 12 frames, then a 20-frame rack focus; `defocus` 0.33 to 0.8 s, default 14 frames, 6 of them out of focus; `blowout` 0.8 to 2.0 s, default 42 frames, its white rising over 6 frames and clearing over 30; the fade to black 23 frames | Transition ranges and defaults, measured on the reference. | `build.py` `MACRO_KINDS`; `kit/seams.js` `SEAM`; `tests/macro3d-build-test.py` |
| `in.kind`: `open`, `cut`, `push`, `dissolve`, `iris`, `zoom`, `defocus`, `blowout`; `ease`: `inOut`, `stop`, `soft`, `long`; `occlude`: `true`, `false`, or `#RRGGBB` | The allowed transition values. Unknown fields stop the build. | `build.py` `macro_transition`; `tests/macro3d-build-test.py` |
| First vignette: no `anchor`, `in` `{ "kind": "open" }`; `open` only there | The opening light-up and pull-back. | `build.py` `macro_transition`; `tests/macro3d-build-test.py` |
| A transition at most 60 % of its own vignette | Longer stops the build with `transition too long`. | `build.py` `check_vignettes`; `tests/macro3d-build-test.py` |
| At most 3 `zoom` or `blowout` transitions within 1 s | WCAG 2.3.1 flash limit. | `build.py` `MACRO_FLASHES`, `check_vignettes` |
| A `cut` needs a 20 ms window below -45 dBFS in the 0.4 s before its anchor | Otherwise `cut outside silence`. | `build.py` `quiet_windows`, `check_vignettes` |
| Camera moves: `reveal` 1.5 s; `pushStop` 0.8 s; `pushSoft` 26 frames; `pullTilt` 1.1 s; `longPull` 46 frames; `turntable` 90 degrees in 15 frames; `camera` `fov` 35 | Camera defaults, measured on the reference. | `kit/camera.js`, `kit/motion.js` `FLIGHT_PEAK` |
| `particleSheet` 28 frames; `dissolve` 9 frames; `grow` in 34 and out 17 frames; `pathGrow` one segment per 12 frames by default; `rimFlash` 3 frames up and 15 down; `stack` 6 frames per drop; `popIn` 6 frames | Effect defaults. | `kit/fx.js` |
| `sfx` `sound`: `boom`, `pop`, `click`; `beat` a beat of the same row | Allowed row sounds. | `build.py` `MACRO_SOUNDS`; `tests/macro3d-build-test.py` |
| A boom 0.25 s before its move, at least 3.0 s apart; the opening boom at 0.10 s | Boom placement and rationing; dropped booms are printed. | `build.py` `BOOM_LEAD`, `BOOM_GAP`, `macro_cues`; `tests/macro3d-build-test.py` |
| Boom gain 1.22, bed gain 2.09 | The bundled files' gains at the house targets, from `scripts/sfx-gain.py`. | `add-sfx.py` `G_BOOM`, `G_BED` |
| End card at the later of 2.5 s after the last vignette starts and 0.3 s after the last spoken syllable; a hard switch with no swoosh | When the last vignette ends. | `build.py` |
| `look.json` colours: `#RRGGBB` or the name of a palette role that holds `#RRGGBB` | Every key in [Colours](#colours-lookjson). | `scripts/look.py`; `tests/macro3d-build-test.py` |

## Checks

Build with `bash scripts/make.sh` and read the printed macro3d vignette table and any dropped booms. From a
scene-flow source checkout, `python3 tests/macro3d-build-test.py` covers the build rules. Image quality and
timing against the voice need a contact sheet and a human viewer:

```bash
npx --yes hyperframes@0.9.84 snapshot --at "<t1>,<t2>" --no-end --timeout 170000 -o snapshots/macro3d
```

Take snapshots in the middle of each transition, on the white frame of a `zoom`, and while a magnifier types.
Check that no overlay is clipped by the frame edge, that no title, label, or counter overlaps the caption box, and
that in 16:9 subjects stay inside the safe area. Render with the hardware GPU and check that the second line of
the render summary says `hardware gpu`:

```bash
npx --yes hyperframes@0.9.84 render "<project>" --browser-gpu --player-ready-timeout 180000 -o out.mp4
```
