# Papercraft theme

Papercraft is a 3D paper-craft diorama. Cut-paper cards stand on hinges over a printed paper ground: trees, mountains,
clouds, a sun, houses. Each card is lit by a warm key light, casts a soft contact shadow, and quivers when it snaps
upright. A tilt-shift lens keeps one band sharp and blurs the near and far ground, so the set reads as a small model.
Scenes change with a camera glide, a fold where the old cards fall flat and new ones stand up, or a cut. Captions sit
on a cream paper strip. Select it with `--theme papercraft` when creating a project.

The theme is a thin adapter over the bundled `papercraft` skill. Its kit files `paperkit-2d.js`, `paperkit-3d.js`, and
`paper-motion.js` are copies of that skill's `assets/lib/`; see [Kit](#kit). Read that skill's
`references/structures.md`, `references/look.md`, and `references/palettes.md` before you design new pieces. Its
`references/three-js.md` explains the card, shadow, and lens code the kit uses. Do not follow its frame loop,
its `FlapSpring` instances, or its `performance.now()` timing: scene-flow frames depend only on time, and the stage
drives every hinge for you.

## Create and build a project

```bash
python3 "<skill>/scripts/new-project.py" "<folder>" --name "Tên video" --voice "<recording>" --theme papercraft
cd "<folder>"
```

The project root gets `vignettes.json`, `look.json`, a `vignettes/` folder with one module per vignette and the
shared world `vignettes/valley/valley.js`, and a sample `SCRIPT.md` about the water cycle. `assets/audio/` gets the
three paper sounds. Replace the sample script, vignettes, world, and anchors with your own. Run the normal alignment
steps to create `syl-times.json`, then build with `bash scripts/make.sh`.

```bash
python scripts/asr.py small
python scripts/plan-beats.py
python scripts/align-asr.py
bash scripts/make.sh
```

`scripts/build.py` validates `vignettes.json`, resolves every anchor and beat against `syl-times.json`, and prints the
`papercraft vignette table:` with each id, transition, anchor, start, and end. Fix any reported error before
previewing. Do not run `scripts/build.py` alone; it does not add captions.

## `vignettes.json` structure

The root object has one `vignettes` list. Vignettes play in list order.

| Field | Rule |
|---|---|
| `id` | Lowercase letters, digits, `-` or `_`. The module is `vignettes/<id>.js`. Ids are unique. |
| `anchor` | `{ "sentence": n, "word": "..." }`. The vignette starts when that word is spoken. The first vignette has no anchor and starts at 0. |
| `beats` | Optional object of name to anchor. Each beat must fall inside its own vignette. The module reads it with `kit.beat(name)`. |
| `in` | The transition into this vignette; see [Transitions](#transitions). The first vignette uses `{ "kind": "open" }`, which is also its default. Every other vignette defaults to `cut`. |
| `sfx` | Optional list of `{ "beat": "<beat name of this row>", "sound": "flap" \| "slap" \| "rustle" }`. See [Sound](#sound). |

## Shared worlds

One world is one printed page with its standing cards. Build it once and share it:

```js
const world = await kit.world("valley", valleyWorld);
```

`kit.world(key, factory)` runs `factory(kit)` once per page and returns the same `{ scene, update?(time) }` to every
vignette that names `key`. The factory calls `kit.stage()` first and then makes its pieces. Pieces made inside the
factory belong to the world and stand in every vignette of that world. Pieces made in `build()` belong to that
vignette only: they rise when it starts and fold when it ends. The sample exports `valleyWorld`, its camera `VIEWS`,
and its piece makers from `vignettes/valley/valley.js`, and every vignette imports them.

## Vignette modules

```js
// vignettes/<id>.js
import { valleyWorld, VIEWS, sunCard } from "./valley/valley.js";

export async function build(kit) {
  const world = await kit.world("valley", valleyWorld);
  const camera = kit.camera(VIEWS.river);
  const [pts, paint] = sunCard(kit);
  kit.pop(pts, paint, { x: 7, z: -24, at: kit.beat("warm") - 0.1 });
  return { scene: world.scene, camera, update(t) { /* set everything from t, the local time in seconds */ } };
}
```

- Return the world's scene, a camera from `kit.camera(view)`, and `update(t)`. `update(t)` depends only on `t` and
  is safe under out-of-order seeks.
- Do not rotate hinges yourself. The stage raises and folds every piece from `vignettes.json`. To time one piece by
  hand, pass `at` or `fall` in local seconds, for example on a beat.
- To move the camera inside a vignette, call `kit.glide(camera, t, { from, to, start, dur })` in `update(t)`.
- `build.py` rejects `random`, `Date`, `performance`, `requestAnimationFrame`, `setAnimationLoop`, `setTimeout`,
  `setInterval`, `Clock`, `Timer`, `getDelta`, `GlitchPass`, `FilmPass`, `fetch`, `XMLHttpRequest`, `WebSocket`,
  and `http`, `https`, or `ws` URLs in vignettes and `assets/papercraft/`, comments included. Use `kit.rng(seed)` for
  variation.

## Look

### Colours: `look.json`

`look.json` holds every colour. `palette` names the paper stocks: `ground` for the printed page, `stock` for the
card paper, `leak` for the warm light that bleeds through thin paper, `ink`, `accent`, and one role per subject
such as `grass`, `hill`, `leaf`, `water`, `cloud`, `sun`, and `rain`. `background` sets the key, fill, and sky
lights and the lens `haze`. `caption` sets the strip, its edge, and the read and unread word colours. Vignettes
read colours from `kit.PALETTE` and `kit.BG`; never write a hex colour in a vignette. Pick palettes from the
bundled skill's `references/palettes.md`: matte, warm, slightly desaturated stocks, no pure white and no neon.

### Setting

The ground is one printed sheet: watercolour washes, torn-paper fields, and ribbons for rivers and roads, painted
by the world's `print(t)` on a canvas and multiplied with the paper texture. Cards stand on that sheet. Each card
has a painted face, a thin pale cut edge, and real thickness. Use `cross: true` for round things seen from any side,
such as trees, and flat cards for mountains, clouds, and houses that face the camera. Nothing stands plumb: the kit
gives every card a small random lean and a small turn toward the camera.

Light is warm and low from the upper left. Do not add lights, fog, or bloom. Do not change the time of day; this
theme has no light transition.

## Motion grammar

Every card moves on a hinge at its base. A rising card snaps upright fast, overshoots, and quivers to rest. A
folding card twitches up, then falls flat with a small bounce. This is the bundled skill's `FlapSpring`, stepped
once into tables at page load, so any frame is a pure function of time. Cards rise nearest first in a wave that
runs back into the set, and fold farthest first so near cards land on top. Each card gets a small seeded delay so
a row never moves as one block.

Trees and grass with `sway` lean in a slow wind; the lean is zero while the card lies flat.

### Transitions

| `in.kind` | What the viewer sees | Use it for |
|---|---|---|
| `open` | The first vignette only. The page lies flat, then every card stands up in a wave from front to back. | The first frame of the film. |
| `glide` | The camera glides from the previous view to this one with a smootherstep curve. The previous vignette's own cards fold flat in the first part; this vignette's own cards stand up in the second part. | Moving the eye across one world, the default between ideas in one place. |
| `fold` | The previous vignette's own cards fold flat. When they lie flat, the frame changes to this vignette, and its cards stand up. | A change of state in the same place, such as white clouds giving way to rain clouds, or a change of world. |
| `cut` | A hard cut. This vignette's cards are already standing. | A fast turn in the script. Use it rarely. |

A `glide` needs both vignettes in the same world; the stage stops with an error otherwise. Use `fold` or `cut` to
change world. `dur` is optional on `open`, `glide`, and `fold`; [Contracts](#contracts) gives the defaults and the
ranges. A default `dur` shortens to fit a short vignette, but never below its minimum. An explicit `dur` must fit
in the vignette, as the transition-length rule in Contracts states. A fold is longer than a glide because the old
cards must land before the new ones rise.

### Entry and exit patterns

- Make the subject of a sentence a card of this vignette and time it to the spoken word with `at: kit.beat(name)`.
  Pull it a little earlier than the beat, so the card is upright when the word lands.
- Keep the world's cards for the set. They stand through the whole film and never compete with the subject.
- Particles such as rain or vapour fade in and out with `update(t, amount)`; they do not pop.

## Composition

Author every view for 16:9. A view is `{ target, yaw, pitch, dist, fov }` in world units and degrees. In a 9:16 frame
the kit keeps the lens on the short side and moves the camera closer, so the same view frames the same subject. Check
both formats on the contact sheet: a wide 16:9 view shows less from side to side in 9:16, so keep the subject near
the target. Keep the subject in the sharp band of the lens: `kit.setView` moves the focus to the view's `focus` or
`target`.

Keep a clear sky or plain ground behind the caption strip in 9:16. Keep the lower part of the 9:16 frame for
ground detail, not for the subject, because the platform buttons cover it.

### 16:9 layout

The page is 1920 x 1080. Subjects and overlays stay in the 16:9 safe area. The subtitle line sits at the bottom;
keep the subject above it.

## Captions

In 9:16, captions are one short line on a cream paper strip in the top band, with a thin dark cut edge, a soft warm
shadow, and a small tilt. Unread words are a muted ink; each spoken word turns ink and stays ink. Lines change with a
hard cut. In 16:9, the theme uses the shared plain subtitle line: white text on a dark box, no word lighting.

## Kit

`build(kit)` receives the kit from `assets/papercraft/kit/index.js`. The header comment of that file is the full
reference.

| Group | Members |
|---|---|
| World | `world(key, factory)`, `stage({ bounds, ground, print, ppu, target, keyDir, lens })`. `print(t)` paints the ground with `t.g`, `t.X`, `t.Z`, `t.washes(colours)`, `t.torn(points, fill)`, and `t.ribbon(control, half, fill)`. |
| Pieces | `card(pts, paint, opts)`, `cross(pts, paint, opts)`, `piece(node, { x, z, y, yaw, size, rest, sway, at, fall })`, `pop(pts, paint, { cross, scale, card, ...piece })`, `layers(x, z, rows, opts)`. `pts` is an outline in world units with the hinge along its base, and `paint(P)` paints the face with the print helpers of `paperkit-2d.js`, such as `P.fill`, `P.layer`, and `P.marks`. Build outlines with `P2.shape`. |
| Camera | `camera(view)`, `setView(camera, view)`, `blendView(a, b, x)`, `glide(camera, t, { from, to, start, dur })`, `focus`. |
| Effects | `particles({ shape, color, area, from, to, count, speed, drift, seed })` returns `{ mesh, update(t, amount) }`. `DROP` and `CURL` are outlines for rain and vapour. `sway(t, x, z, amp)` is the wind angle. |
| Other | `beat(name)`, `PALETTE`, `BG`, `W`, `H`, `rng(seed)`, `smootherstep`, `THREE`, `P2`, `P3`. |

The derived kit is deterministic. `flap.js` turns `FlapSpring` into tables. `fx.js` computes particles in closed
form. `index.js` schedules every hinge from `vignettes.json` before the first frame. Do not edit the kit for one
video; a kit change belongs to the theme.

## Models

A papercraft model is a maker function that returns a card outline and its paint, or a world factory that prints a
page and places its cards. The sample makers are `sunCard`, `cloudCard`, `stickPiece`, the tree and mountain makers,
and `valleyWorld` in `vignettes/valley/valley.js`. Keep makers in a folder under `vignettes/` and import them from
the vignette modules. Follow the bundled skill's `references/structures.md` for the card mechanisms. The
`model-builder` sub-agent and the channel library work as in the [neon3d guide](neon3d.md#models); a papercraft
model folder holds the maker module instead of a three.js group factory.

## Sound

Papercraft ships its own paper foley in `assets/audio/`: `sfx-flap.mp3`, `sfx-slap.mp3`, and `sfx-rustle.mp3`. The
bundled skill's `paper-sound.js` rendered them once through `scripts/paper-foley.mjs`. There is no music bed, no
swoosh, and no opening thud. `build.py` writes the cues into `ledger.json`, and `scripts/add-sfx.py` mixes them.

| Event | Sound |
|---|---|
| `open`: the first card snaps upright | `flap` |
| `fold`: the first old card lands flat | `slap` |
| `fold`: the first new card snaps upright | `flap` |
| `sfx` row on a beat | the row's `flap`, `slap`, or `rustle` |
| `glide` and `cut` | none |

Paper sounds are sparse. Two author `sfx` rows too close together stop the build with `sfx too close`. An automatic
cue too close to another sound is dropped, and `build.py` prints it, for example
`sfx: flap at 0.33 dropped, within 0.5 s of the sound at 0.20`.

## Contracts

Exact values that code or a check enforces. Everything above describes intent; these rows are the numbers behind it.

| Value | Meaning | Enforced by |
|---|---|---|
| 1080 x 1920; 1920 x 1080 with `--format 16x9` | The page, canvas, and renderer size; `kit.W` and `kit.H`. | `theme.css`, `16x9/layout.css`, `kit/frame.js`; `tests/papercraft-build-test.py` checks the 16:9 page |
| `open` 1.6 s, range 1.0 to 3.0 s; `glide` 1.2 s, range 0.6 to 2.5 s; `fold` 1.4 s, range 1.0 to 2.0 s; `cut` takes no `dur` | Default `dur` and allowed range per kind. | `build.py` `PAPER_KINDS` |
| A transition `dur` is at most 60% of its vignette | A default `dur` shortens to fit, not below its minimum; an explicit one stops the build with `transition too long`. | `build.py` `check_vignettes` |
| `open`: rise from 0.1 s to `dur` - 0.3 s | Hinge windows in seconds from the vignette start. | `kit/index.js` `windows` |
| `glide`: fall from 0 to 0.2 x `dur`, rise from 0.5 x `dur` to `dur` - 0.25 s | | `kit/index.js` `windows` |
| `fold`: fall from 0 to 0.2 x `dur`; frame change at 0.2 x `dur` + 0.68 s; rise from there to `dur` - 0.25 s | 0.68 s is the time a folding card takes to lie flat. | `kit/index.js` `windows`, `LAND` |
| Hinge delay per card 0 to 0.035 s, seeded | So a row never moves as one block. | `kit/index.js` `makePiece` |
| Hinge tables at 240 Hz for 3 s, four size buckets | `flapAt(t, size, up)` matches direct `FlapSpring` stepping at every table point and does not depend on call order. | `kit/flap.js`; `tests/papercraft-build-test.py` |
| Flap 0.33 s after an `open` starts; slap 0.60 s after a `fold` starts; flap 0.2 x `dur` + 0.91 s after a `fold` starts | Automatic cue times. | `build.py` `paper_cues` |
| Paper sounds at least 0.5 s apart | Author rows closer than this stop the build; an automatic cue closer than this to any sound or the end card is dropped. | `build.py` `PAPER_GAP` |
| Gains: flap 0.457, slap 0.232, rustle 0.380 | Each file's measured mean to its target level under the voice. | `add-sfx.py` `G_FLAP`, `G_SLAP`, `G_RUSTLE` |
| Caption band at top: 300 px, height 124 px, left: 192 px and right: 192 px | The 9:16 caption strip, inside the safe zone. | `theme.css` `.kc` |
| Captions 60 px / 800 on a strip with a 3 px edge; one line of 2 to 5 words, at most 16 characters; 0.10 s gap; hard cut; read words stay lit | The 9:16 caption type and grouping. | `theme.css` `.kin`; `karaoke.py` `THEME_SETTINGS["papercraft"]` |
| Subtitles 44 px / 600 at bottom: 56 px, inside left: 160 px and right: 160 px | The 16:9 subtitle line, white on a dark box, no word lighting. | `16x9/layout.css`; `karaoke.py` 16x9 path; style.md §10 |
| 16:9 safe area x 160 to 1760, y 80 to 900 | Where subjects stay in 16:9. | style.md §10; check it on the contact sheet |
| A view taller than wide comes 1.3 x closer and keeps the lens on the short side | Same subject framing in 9:16 and 16:9. | `kit/index.js` `applyView`, `CLOSER` |
| Shadow box 40 units, distance 90, map 2048 | One key light shadow for every world. | `kit/index.js` `SHADOW` |

## Checks

Build with `bash scripts/make.sh` and read the printed papercraft vignette table and any dropped cues. From a
scene-flow source checkout, `python3 tests/papercraft-build-test.py` covers the build rules and the hinge tables.
Image quality and timing against the voice need a contact sheet and a human viewer:

```bash
npx --yes hyperframes@0.9.84 snapshot --at "<t1>,<t2>" --no-end --timeout 170000 -o snapshots/papercraft
```

Take snapshots in the middle of each `glide` and `fold`, and just after each `at` beat. Check that every subject card
is upright when its word is spoken, that cards stay inside the frame in both formats, and that the caption strip
never covers a subject. Seek one time twice, in reverse order, and confirm the frames match. Render with the hardware
GPU and check that the second line of the render summary says `hardware gpu`:

```bash
npx --yes hyperframes@0.9.84 render "<project>" --browser-gpu --player-ready-timeout 180000 -o out.mp4
```
