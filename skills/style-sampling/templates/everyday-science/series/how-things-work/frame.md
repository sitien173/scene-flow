# Frame and visual identity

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

`new-episode.py ... --template everyday-science/how-things-work --format 16x9` copies the kit’s `16x9/layout.css` into `parts/`. `build.py`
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
[Motion grammar](editing.md#motion-grammar). Keywords turn `caption.key`, red by default, once spoken. Set them per video in
`KEYS` in `scripts/karaoke.py`:

```python
KEYS = ["tủ lạnh", "hơi nóng", "dàn lạnh", "ga lạnh", "máy nén", "dàn nóng", "giảm áp", "lưng tủ"]
```

A multi-word keyword is lit as one unit, like `COMPOUNDS`, and is matched without case or punctuation.
Replace the sample list for each video.


## Contracts

Exact values that code or a check enforces, or that a vignette must pass exactly. Everything above describes intent;
these rows are the numbers behind it.

| Value | Meaning | Enforced by |
|---|---|---|
| 1080 x 1920; 1920 x 1080 with `--format 16x9` | The page, canvas, and stage renderer size; the kit's `kit.W` and `kit.H`. Without a page the kit uses 1080 x 1920. | `theme.css`, `16x9/layout.css`, `build.py` `@@width@@` and `@@height@@`, `kit/frame.js`; `tests/everyday-science-build-test.py` checks the 16:9 page |
| 30 fps | `kit.frames(n)` is `n / 30` seconds; the ledger `fps`. | `kit/motion.js` `FPS`, `build.py` ledger |
| Caption band at top: 288 px, height 108 px, left: 192 px and right: 192 px | The 9:16 caption line, inside the safe zone at x 192 to 888. | `theme.css` `.kc` |
| Captions 80 px / 800; one line of 3 to 5 words, at most 15 characters; 0.10 s gap between lines; hard cut; read words stay lit | The 9:16 caption type and grouping. | `theme.css` `.kin`; `karaoke.py` `FORMAT_SETTINGS["vignettes"]` |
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
| `in.kind`: `cut`, `move`, `light`; `ease`: `inOut`, `stop`; `light`, `to`, root `light`: `day`, `dusk`, `night`; `occlude`: `true`, `false`, or `#RRGGBB` | The allowed transition values. Unknown fields stop the build. | `build.py` `toon_transition`, `resolve_vignettes`; `tests/everyday-science-build-test.py` |
| First vignette: no `anchor`, `in` exactly `{ "kind": "move", "open": true }`; `open` only there | The opening crane. | `build.py` `resolve_vignettes`, `toon_transition`; `tests/everyday-science-build-test.py` |
| `move` `dur` 0.43 to 1.37 s, default 25 frames; `open` `dur` 1.0 to 3.0 s, default 76 frames; `light` `dur` 0.27 to 1.2 s, default 0.6 s; `dim` 0.3 to 1.0 | Transition ranges and defaults. A default crane shortens to 60% of a short first vignette, but not below 1.0 s. | `build.py` `TOON_KINDS`, `TOON_OPEN`, `check_vignettes`; `tests/everyday-science-build-test.py` |
| A `move` or `light` at most 60% of its own vignette | Longer stops the build with `transition too long`. | `build.py` `check_vignettes`; `tests/everyday-science-build-test.py` |
| A `cut` needs a 20 ms window below -45 dBFS in the 0.4 s before its anchor | Otherwise `cut outside silence`. | `build.py` `quiet_windows`, `check_vignettes` |
| `id` matches `[a-z0-9][a-z0-9_-]*`, unique, with `vignettes/<id>.js`; beats inside their vignette; anchors strictly increasing and before the voice ends | Row rules. | `build.py` `resolve_vignettes`, `check_vignettes`; `tests/everyday-science-build-test.py` |
| `sfx` `sound`: `pop`, `laser`, `click`; `beat` a beat of the same row | Allowed row sounds. | `build.py` `CLEANUI_SOUNDS`; `tests/everyday-science-build-test.py` |
| Pops at least 3.0 s apart and none within 0.5 s of a swoosh or the end card | Pop rationing; dropped pops are printed. | `build.py` `POP_GAP`, `toon_cues`; `tests/everyday-science-build-test.py` |
| End card at the later of 2.5 s after the last vignette starts and 0.3 s after the last spoken syllable | When the last vignette ends. | `build.py` |
| `look.json` colours: `#RRGGBB` or the name of a palette role that holds `#RRGGBB` | Every key in [Colours](frame.md#colours-lookjson). | `scripts/look.py`; `tests/everyday-science-build-test.py` |

