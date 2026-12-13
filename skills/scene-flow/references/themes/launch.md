# Launch theme

Launch is a bright product-launch film for an app. The camera lives around one laptop screen. Short titles rise on a
soft white ground; a black island pill opens into a tool panel; each tool gets its own screen, and the screens before
it shrink into the corners as thumbnails; a recap lays every screen out as a grid; the work gathers into one dot that
becomes the island again; the camera tracks along the bezel to the whole device, and the video ends on a pull back
to the laptop with the brand rising above it. Captions are one light pill under the screen, with the word being read
in a blue gradient. Select it with `--theme launch` when creating a project. Everything is DOM and CSS 3D drawn by the
kit from the seek time; there is no WebGL.

The sample `SCRIPT.md` is an original script about an invented office helper app, Lumo: one small button that opens a
panel of four tools, a send step, a recap, and a closing line. The reference video's product, wording, and screens are
not reused.

## Create and build a project

```bash
python3 "<skill>/scripts/new-project.py" "<folder>" --name "Tên video" --voice "<recording>" --theme launch
cd "<folder>"
```

The project root gets `cues.json`, `look.json`, the sample `SCRIPT.md`, and `vignettes/laptop-mockup/`.
`assets/launch/kit/` holds the camera, seam, and effect code. The alignment, caption, seam, and sound steps are the
standard ones in `scripts/make.sh`. Add `--format 16x9` for a YouTube frame; see "16:9 format".

## `cues.json` structure

`cues.json` has the same three keys as cleanui: `scenes`, `beats`, and `sfx`. Every time is an anchor, a sentence
number and a word, resolved against `syl-times.json` by `build.py`.

Each `scenes` row is a **shot**: what the camera frames and the seam that opens it. HyperFrames sees two clips, the
canvas `#sc-canvas` and the end card `#sc-ec`. `build.py` writes the shot list into `stage.part` through
`@@shots@@` and into `ledger.json` under `shots`.

| Key | Meaning |
|---|---|
| `scenes` | Ordered shot list. Each row has `id` and `kind`. The first shot starts at 0 and has no `in` or `at`. Every later shot needs `in` and `at`. |
| `beats` | Named anchor words that drive the effects in `timeline.js`. The name is `<shot>-<what>` and the anchor must sit inside its shot. |
| `sfx` | Sound per beat. Each row names a beat and one of `pop`, `laser`, `click`. |

Shot `kind`:

| `kind` | What the camera frames | Element in `scenes.part` |
|---|---|---|
| `title` | Text and marks on the bare ground, full frame | `.lk-shot.lk-title#s-<id>` |
| `screen` | A close-up of the laptop screen: 9:16 crops to the screen at full width, 16:9 fits the whole screen in the content box | `.lk-shot.lk-screen#s-<id>` |
| `device` | The whole laptop, smaller, with its bezel and base; a `tilt` effect row can track it along the bezel | `.lk-shot.lk-screen#s-<id>` |
| `recap` | The screens of the shrink chain before it, laid out as a grid with a label under each | `.lk-shot.lk-recap#s-<id>` with one `.lk-label` per screen |

Shot `in`, the seam into the shot, from `LAUNCH_IN` in `build.py`. Durations are the measured frame counts at 60 fps:

| `in` | Seam | Swoosh |
|---|---|---|
| `fade` | A crossfade between the two shots | no |
| `rise` | The new screen rises from below on an expo ease-out while the old shot fades under it | yes |
| `push` | The camera flies into the old shot, which blurs and fades; the new one resolves from a blur | yes |
| `pull` | The camera backs out of the old shot; the new one arrives from close and sharpens | yes |
| `whip` | Both shots travel sideways under a heavy blur that peaks mid-move | yes |
| `shrink` | The new screen is already underneath; the old one shrinks into the next free corner and stays there as a thumbnail | no |
| `recap` | The current screen and its corner thumbnails move into the recap grid; the labels fade in as they land | no |
| `cut` | A hard cut; the shrink chain and its thumbnails end | no |

The end card always follows the last shot with the end pull: the camera backs out of the last screen to the whole
laptop, the brand rises above it, the slogan fades in below, and the frame fades to white. `build.py` sets its time.

Rules that `build.py` enforces with an error:

- Shot ids are lowercase letters or digits, unique, and not `ec`. Shot start times are strictly increasing.
- `kind` must be one of the four kinds above (`invalid kind`).
- `shrink` and `recap` keep the screen before them, so they must follow a `screen` shot; `shrink` opens a screen;
  `recap` opens a recap and a recap opens with `recap`. The fifth `shrink` in a row fails, because the screen has
  four corners (`invalid in`).
- A shot must last at least as long as its seam (`shot too short`).
- Captions always sit under the screen in 9:16 and at the bottom in 16:9, so a shot with `band` fails (`invalid band`).
- A beat must name an existing shot and fall inside it. A sound must name an existing beat and one of the three sounds.

## Scene markup and tokens

`scenes.part` holds the canvas clip and the end card clip.

- `#sc-canvas > #w-canvas` holds `#lk-laptop`, which the laptop-mockup model fills, and one `.lk-shot` per shot.
  The kit places each shot itself; do not position a `.lk-shot` in `scenes.part`. Screen content is laid out at the
  screen's design size and scaled with it.
- Title tokens: `.lk-mark` with `.lk-logo` and `.lk-name`; `.lk-roll > .lk-roll-in` with one span per rolled word;
  `.lk-shine` for the gradient word; `.lk-h` for a headline; `.lk-pillwrap > .lk-pill` for the pill a headline folds into.
- Island tokens: `.lk-isl-wrap > .lk-island` holds `.lk-isl-head`, a `.lk-dot` and a label, and optionally
  `.lk-isl-panel` with `.lk-tools > .lk-tool`. `data-open="WxH"` on the island sets its open size; the kit sizes the
  panel to match. For a status swap, give the head `.stack` spans holding an `.idle` and a `.done` child.
- Screen content tokens: `.lk-desk` (the wallpaper), `.lk-apptitle` (a centred app title), `.lk-photos > .lk-photo`,
  `.lk-card` with `.lk-subject`, `.lk-chip`, `.lk-rows > .lk-row` with a `.size` span, `.lk-devices > .lk-dev`,
  `.lk-team > .lk-face`, `.lk-field > .lk-mini`, and `.lk-dock`.
- Wrap each text label inside an icon tile in its own `<span>`, as `.lk-tool` does, so the layout check can measure it.
- `#sc-ec` holds `#ec-mark > #ec-rise` with the logo and brand, `#ec-slogan`, and `#lk-white` for the closing fade.
- Icons come from the `i-*` symbols in `head.part`: `i-sparkles`, `i-copy`, `i-file`, `i-laptop`, `i-send`.

`timeline.js` sets `window.LK_FX`, one row per effect: `[effect, selector, start, ...params]`. Each start is a
`@@t:<beat>@@` token from `cues.json` beats. `tl.set({}, {}, @@end@@);` stays the last line.

## Look

Clean, bright, and product-like. A near-white ground, navy type in heavy weight, one blue for keywords and the logo,
and one black island as the only dark accent. Screens are soft blue-grey with white cards and gentle shadows. No
outlines, no textures, no grain.

- Type: Be Vietnam Pro, weights 600, 700, and 800. Titles are 800 with slightly tight tracking.
- Shadows are soft and navy-tinted under cards, the island, the caption pill, and the laptop.
- The laptop is a black bezel with a camera notch, an aluminium lid edge, a base lip, and a soft floor shadow.

### Colors and background

`look.json` holds every colour. `build.py` writes them into CSS variables through `scripts/look.py`.

| Key | Role |
|---|---|
| `palette.paper`, `palette.ground` | The page: a soft radial from paper at the centre to ground at the edges |
| `palette.recap` | Recap backdrop |
| `palette.canvas` | Screen wallpaper under the content |
| `palette.surface` | Cards, rows, chips, and the end card |
| `palette.island`, `palette.on-island` | The black island and pill, and the text on them |
| `palette.ink`, `palette.navy` | Body text and headline text |
| `palette.accent`, `palette.key-to` | The keyword gradient, from accent to key-to |
| `palette.logo-a`, `palette.logo-b`, `palette.logo-c` | The three layers of the logo tile |
| `palette.pill` | The caption pill |
| `palette.idle`, `palette.good` | The island's status dot before and after the work |
| `palette.line` | Hairlines and placeholders |
| `palette.metal`, `palette.bezel` | The laptop's lid edge and base, and its bezel |
| `background.color`, `background.to` | The radial's centre and edge |
| `caption.lit`, `caption.unlit` | The keyword gradient's start colour, and the caption text colour |

## Motion grammar

Motion is quick and confident: expo ease-outs on arrivals, cubic eases on moves, blur on every fast move, and short
springs on the island. Nothing loops or idles.

- One camera. Every seam is a camera move or a shared-element move; nothing cuts except `cut` and the end card.
- Seams that cover distance carry blur that peaks mid-move: `push`, `pull`, `whip`.
- Shared elements: a screen that shrinks to a corner, or moves into the recap grid, is the same element moving, never
  a copy that cross-fades.
- Text arrives letter by letter or as a roll, and leaves to the left with a blur.
- Captions enter with a blur and a slight scale-up and leave with a blur at a sentence end; the kit draws both.
- The end pull follows its own measured curve; the brand rises from behind a mask edge with a blur.
- Hold every reading line long enough for the motion check; see "Checks".

## Composition

- 9:16: the screen close-up fills the frame width and centres a little above the middle. Titles sit centred above the
  line where TikTok's action rail narrows the safe zone. The caption pill sits under the screen in the narrower lower
  safe band. App titles sit centred near the top of the screen, clear of the top corner thumbnails.
- Screen content that must be read stays in the middle of the screen, because the 9:16 close-up crops it and the
  thumbnails cover the corners.
- Recap labels sit centred under their grid cards.
- End card: the laptop at about nine tenths of the frame width, the brand above it, the slogan below.
- Watermarks sit in two corners.

## 16:9 format

`--format 16x9` builds a 1920 x 1080 frame from the same project, following style.md section 10.

- Plain subtitles at the bottom replace the caption pill; no word lighting; the kit leaves them alone.
- The screen close-up fits the whole screen in the content box, so it is smaller than in 9:16 and nothing is cropped.
- Titles and file rows centre in the wide frame; the end card centres the brand, laptop, and slogan.
- `16x9/layout.css` holds the overrides. The kit reads the frame size from `frame.js`.

## Patterns and where the kit uses them

Pattern ids are the shot names measured on the reference promo. Seams live in `assets/launch/kit/shots.js` `SEAMS`; effects in
`assets/launch/kit/fx.js` `FX`; curves in `motion.js`; framing in `layout.js`.

| Pattern | What it does | Kit |
|---|---|---|
| P01 logo pop | The logo tile pops in with an overshoot | `FX.logo`, `motion.logoPop` |
| P02 letter rise | Each letter rises and sharpens, staggered; with a logo before it, the row slides so the mark starts centred | `FX.letters` |
| P03 word roll | The words roll up one line at a time and stop on the last; an optional wait clears the spot first | `FX.roll` |
| P04 gradient shift | The keyword gradient sweeps across a word | `FX.shine` |
| P05 blur exit left | Text leaves left, accelerating, with a blur | `FX.exit` |
| P06 letter spread | The letters drift apart, capped to stay in the content box | `FX.spread` |
| P07 text to pill | A headline collapses and the island pill grows past its width and settles | `FX.pill` |
| P08 screen rise | Seam `rise` | `SEAMS.rise` |
| P09 pull blur | Seam `pull` | `SEAMS.pull` |
| P10, P23 push blur | Seam `push` | `SEAMS.push` |
| P11 island status | The status dot turns from idle to good and the label swaps | `FX.status` |
| P12, P13 island expand and collapse | The pill widens, the panel unfolds on a spring, then folds back | `FX.island`, `motion.spring` |
| P14 caption pill | Caption entry and exit | `fx.captions`; `karaoke.py` launch settings; `theme.css` `.kc`, `.kin`, `.kb` |
| P15 burst to grid | Cards fly out from the middle to their places | `FX.burst` |
| P16 depth focus | A tilted, blurred card turns to face the camera and sharpens | `FX.focus` |
| P17 flat row | Rows slide in from the right, staggered | `FX.rows` |
| P18 shrink to thumbnail | Seam `shrink`: the old screen moves to a corner | `SEAMS.shrink`, `layout.thumb` |
| P19 recap assemble | Seam `recap`: the screens move into the grid | `SEAMS.recap`, `layout.grid` |
| P20 hard cut | Seam `cut` | `SEAMS.cut` |
| P21 dissolve | Seam `fade` | `SEAMS.fade` |
| P22 converge | Cards pop in, then fly one by one into the middle | `FX.converge` |
| P24 dot to island | A dot rises and widens into the island pill | `FX.dot` |
| P25 bezel tilt | A `device` shot turns from an angle to the front view | `tilt` row; `shots.js` `tilt` |
| P26 whip | Seam `whip` | `SEAMS.whip` |
| P27 end pull | The camera backs out of the last screen to the laptop | `SEAMS.end`, `motion.endPull`, `layout.endFrame` |
| P28, P29, P30 end card | Brand rise, slogan blur-in, fade to white | `fx.endCard` |
| P31 device mockup | The laptop around the screen | `vignettes/laptop-mockup` |
| pops | Children pop in one after another | `FX.pops` |

## Sound map

No sound file ships with this theme. Each project picks its sounds through `media-use` or `real-sfx`, per style.md
section 7, and records their credits in `.media/audio/sfx/CREDITS.md`. The reference's audio is not used.

| Sound | Use | Reference sound it stands in for |
|---|---|---|
| `pop` | The logo, the burst, the device pops, the dot into the island | pop, burst, soft ding |
| `click` | The island opening, the send status | click, tick |
| `laser` | Allowed in `sfx`, not used in the sample | none |
| `swoosh` | Added by `build.py` at every `rise`, `push`, `pull`, and `whip` seam, and at the end pull | whoosh |

The sample's beats and sounds are the rows in `cues.json` `sfx`. Music: an upbeat, bright instrumental bed under the
voice through the media-use BGM route. The reference tempo is estimated near 148 BPM.

## Models

The kit holds the look, the camera, and the effects. Objects are models in `vignettes/<name>/`, with the same files as
the neon3d guide's "Models" section: `<name>.js` with the factory, `model.json`, and `preview.png`.

- `laptop-mockup` is the sample's model: a factory `laptopMockup(node, opts)` that builds the bezel, notch, glass, lid
  edge, base, hinge, and shadow as DOM parts inside the box the kit places. `stage.part` imports it and passes it to
  `mount` as `laptop`. Its colours come from `look.json` `bezel` and `metal`.
- A new device, such as a phone, is a new model with the same factory shape. Build it with the `model-builder` agent.
- Models are deterministic: no time-based state of their own; the kit moves the box.

## Original assets and what launch does not use

Launch uses only original or already-recorded assets, listed in `skills/scene-flow/assets/SOURCES.md`: the kit code,
the laptop-mockup model, Be Vietnam Pro, and the Lucide icons in `head.part`. The screens are drawn in CSS.

Not used: the reference's product, logo, wording, screenshots, wallpaper, cursor, music, or sound effects.

## Contracts

Values that code or a check enforces, or that the agent must pass exactly. Everything else is in the sections above.

| Value | Meaning | Enforced by |
|---|---|---|
| 1080 x 1920 | 9:16 frame | `build.py` `FORMATS`; `theme.css` `html, body` and `#root` |
| 1920 x 1080 | 16:9 frame | `build.py` `FORMATS`; `16x9/layout.css`; `launch-build-test.py` `Launch16x9Test` |
| 1440 x 900 | Screen design size; every screen shot is laid out at it and scaled | `kit/layout.js` `SCREEN` |
| `in` frames at 60 fps: `fade` 14, `rise` 28, `push` 27, `pull` 39, `whip` 29, `shrink` 18, `recap` 24, `cut` 0 | Seam lengths | `build.py` `LAUNCH_IN`; `launch-build-test.py` |
| swoosh on `rise`, `push`, `pull`, `whip`, and the end pull | Seams that add a swoosh cue | `build.py` `LAUNCH_IN`, `cleanui_seams`; `launch-build-test.py` |
| `kind`: `title`, `screen`, `device`, `recap` | Shot kinds | `build.py` `LAUNCH_KINDS`; `launch-build-test.py` `test_rejects_unknown_kind` |
| at most 4 `shrink` seams in a row | One corner thumbnail per shrink | `build.py` `launch_shots`; `kit/layout.js` `CORNERS`; `launch-build-test.py` `test_rejects_fifth_shrink` |
| no `band` | Captions have one place per format | `build.py` `invalid band`; `launch-build-test.py` `test_rejects_band` |
| `sound`: `pop`, `laser`, `click` | Beat sounds in `sfx` | `build.py` `CLEANUI_SOUNDS` |
| end card start | The later of the last shot start plus 2.50 s and the last spoken syllable plus 0.30 s | `build.py` `resolve_cleanui` |
| end card length 5.50 s | Measured end pull to the last frame | `build.py` `EC_DUR` |
| `data-open="WxH"` | Island open size in screen pixels; the sample uses 920 x 600 so the panel stays in the 9:16 safe zone | `kit/fx.js` `FX.island` |
| 9:16 safe zone: from 288 to 1248 px down and 120 to 888 px across, narrowing to 780 px below 840 px | Every word and key item stays inside it | `npm run check`, `outside_safe_zone` |
| x 160 to 1760, y 80 to 900 | 16:9 content box | style.md section 10; `kit/layout.js` `BOX` |
| `.kc`: left 120 px, right 300 px, top 1140 px, 96 px high | 9:16 caption pill box, in the lower safe band | `theme.css` `.kc` |
| `.kin`: 46px / 700 | Caption text, the style.md section 3 floor | `theme.css` `.kin` |
| `maxu` 6, `maxc` 22 | Caption units and characters per pill in 9:16 | `karaoke.py` launch settings |
| 16:9 subtitle: bottom 56 px, left and right 160 px, 44px / 600, at most 56 characters | One plain line, no word lighting | style.md section 10; `karaoke.py` `SUBTITLES`; `16x9/layout.css` `.kc`, `.kin` |
| 104px / 800 | Headline `.lk-h` | style.md section 3; `theme.css` |
| 60px / 700 | Tool, row, and chip text in screen pixels; three quarters of it in a 9:16 close-up | `theme.css` `.lk-tool`, `.lk-row`, `.lk-chip` |
| 46px / 700 | Recap labels | `theme.css` `.lk-label` |
| 24px | Watermark text | `theme.css` `.watermark` |
| `window.LK_FX` rows `[effect, selector, start, ...params]` | Effect names must be keys of `FX`, or `tilt`; the selector must match an element | `kit/index.js` `mount` throws |
| `#s-<id>` | One element per shot | `kit/index.js` `mount` throws |
| `tl.set({}, {}, @@end@@);` | Exactly one tail pin, at the end of `timeline.js` | `karaoke.py` |
| colour value | `#RRGGBB`, or the name of a palette role whose value is `#RRGGBB` | `scripts/look.py` |

## Checks

```bash
python3 tests/guide-style-check.py skills/scene-flow/references/themes/launch.md
bash tests/theme-fixture.sh /tmp/sf-launch --theme launch
bash tests/theme-fixture.sh /tmp/sf-launch16 --theme launch --format 16x9
python3 tests/launch-build-test.py
```

The fixture's voice is 36.50 s for the sample script. Its hash is set in `.github/workflows/ci.yml`, in the launch fixture hash step. Run `npm run check` in the built project and snapshot it before
any render, with `npx --yes hyperframes@0.9.84 snapshot --at <times> --no-end -o snapshots/<name>`. Check the title
frames, the island open, each shrink mid-seam, the recap, the whip, the end pull, and the end card, in both formats.
Known warnings in the sample: the watermarks and the corner thumbnails sit outside the safe zone, the thumbnails' tiny
text is under the type floor because it is texture, and the shortest roll word, the file rows, and one short caption
hold under the reading floor.

## Open items and mismatches

These items differ from the reference or from the measured values. Each has a reason.

- Caption size: the floor in style.md section 3 is larger than the reference caption, so captions use the floor.
- Caption pill: the whole phrase shows at once, as in the reference, but the keyword gradient moves word by word with
  the voice, a coordinator decision; the reference has no narration and lights only the last word of each phrase.
- 16:9 uses plain subtitles instead of the pill, per style.md section 10.
- 16:9 screen close-ups are smaller than the reference's full-bleed screen, so the content box holds the whole screen.
- Sounds are substitutes; the stated rights do not cover the reference audio. No music bed ships.
- Island, thumbnail, and thumbnail inset sizes are estimated, not measured.
- The island is larger than the reference so its text meets the floors, and its open width is narrowed for the 9:16
  safe zone.
- Blur is isotropic CSS blur; the reference's motion blur is directional.
- Frame counts were measured at 60 fps; the render runs at 30 fps, so seams round to the nearest frame.
- The dissolve is a crossfade.
- `glb.js` is copied from the 3D kits but unused, because the laptop is CSS 3D.
- The kit, not HyperFrames, draws the caption blur.
- The end pull's first sample is set to the start position.
- Status colours and the laptop metal are estimated.
- The laptop notch is simpler than the reference's.
- Corner thumbnails are scaled copies of screens, so their text is texture and raises check warnings.
- Recap labels are smaller than the key-label floor so five fit under the grid.
- The device framing is smaller than the reference so the tilted edge stays in the frame.
- P05: in the reference the mark and the roll share the line and the mark leaves later; the demo exits the mark first,
  then rolls.
- P03: the roll shows one line, not a wheel with faded neighbours.
- The letter spread is capped in 9:16 so the line stays in the safe zone.
- 9:16 titles sit higher than the reference, above the action rail line; 9:16 file rows are inset from the right.
- The watermark text is smaller than the type floor.
- The roll's first word, the file rows, and one short caption hold under the reading floor of the motion check, to keep
  the measured timing.
