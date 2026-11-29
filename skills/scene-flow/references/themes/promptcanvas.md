# Promptcanvas theme

Promptcanvas is a flat white canvas that a virtual camera flies across. Each request is typed into a prompt box on the
canvas floor. The box shrinks into a one-line floor label, and the result stands up behind it as a white card while
the camera tilts down to look across the floor. A teal connector line runs from one station to the next, and the
camera travels, whips, lifts, or zooms through to follow it. Near the end the camera pulls out over every station,
then the whole canvas collapses into a caret that becomes the brand mark, and a dark end card closes the video.
Captions sit in the top band, one sticky line where spoken words turn ink and unread words stay grey.
Select it with `--theme promptcanvas` when creating a project. The camera is a CSS 3D rig; there is no WebGL
and no 3D model.

This theme has no vignettes. Its shot list, beats, and sounds live in `cues.json`, and its sample `SCRIPT.md` is an
original script about a small bakery that asks an assistant for a website, a printed menu, a posting plan, and an
order page.

## Create and build a project

```bash
python3 "<skill>/scripts/new-project.py" "<folder>" --name "Tên video" --voice "<recording>" --theme promptcanvas
cd "<folder>"
```

The project root gets `cues.json`, `look.json`, and the sample `SCRIPT.md`. `assets/promptcanvas/kit/` holds the
camera and effect code. The alignment, caption, seam, and sound steps are the standard ones in `scripts/make.sh`.

## `cues.json` structure

`cues.json` has the same three keys as cleanui: `scenes`, `beats`, and `sfx`. Times are never typed in by hand.
Each one is an anchor, a sentence number and a word, resolved against `syl-times.json` by `build.py`.

The difference is what a scene is. In promptcanvas each `scenes` row is a **shot**: where the camera looks on the one
canvas, and how it gets there. HyperFrames sees only two clips, the canvas `#sc-canvas` and the end card `#sc-ec`.
`build.py` writes the shot list into `stage.part` through `@@shots@@` and into `ledger.json` under `shots`.

| Key | Meaning |
|---|---|
| `scenes` | Ordered shot list. Each row has `id` and `kind`. The first shot starts at 0 and has no `in` or `at`. Every later shot needs `in` and `at`. A card shot may set `station`. |
| `beats` | Named anchor words that drive the effects. The name is `<shot>-<what>` and the anchor must sit inside its shot. |
| `sfx` | Sound per beat. Each row names a beat and one of `pop`, `laser`, `click`. |

Shot `kind`:

| `kind` | What the camera frames | Element in `scenes.part` |
|---|---|---|
| `prompt` | A new station: the prompt box, typed on the floor, seen straight down | `.pc-station#st-<id>` |
| `result` | A finished piece of work standing behind the station's label | `.pc-card#c-<id>` |
| `ask` | The assistant asks a question before it works, with options | `.pc-card#c-<id>` |
| `reply` | A streamed text answer with an action button | `.pc-card#c-<id>` |
| `publish` | A publish dialog that turns into a success card | `.pc-card#c-<id>` |
| `overview` | Every station and card at once, from high above; at most one per video | none |
| `mark` | The canvas collapses into the caret, which becomes the brand mark; always last, right after the overview | `#pc-mark` |

A card stands at the latest prompt's station. Set `station` to an earlier prompt id to return to that station, as
the sample's `live` shot does.

Shot `in`, the camera move into the shot. `build.py` checks that the move fits the shot, in `PC_IN`:

| `in` | Move | Opens | Station | Swoosh |
|---|---|---|---|---|
| `tilt` | The camera tilts from straight down to the oblique view while the card turns up off the floor; it settles slowly | a card, right after its prompt | same | no |
| `rise` | Like `tilt`, quicker and with a softer landing | a card, right after its prompt | same | no |
| `push` | The card slides in from below while the camera follows | a card | same | no |
| `zoom` | Zoom-through: the camera flies toward the lens and out to the next card, with radial blur | a card | same | yes |
| `whip` | A fast pan with strong motion blur | a prompt or a card | another | yes |
| `lift` | The old view flies up and out; the new prompt comes in from below | a prompt | another | no |
| `travel` | The camera follows the teal line to the next station, pulling out a little at mid-move | a prompt | another | no |
| `overview` | The pull-out over the whole canvas, which then keeps drifting out and turning slowly | the overview | any | no |
| `collapse` | The canvas rushes into the frame centre and fades into the caret | the mark | any | no |

The end card `ec` always starts with a hard cut and no swoosh. `build.py` sets its time; see Contracts.

Rules that `build.py` enforces with an error:

- Shot ids are lowercase letters or digits, unique, and not `ec`. Shot start times are strictly increasing.
- The first shot is a `prompt`. `kind` must be one of the seven kinds above.
- `in` must name a move from the table, open the right kind of shot, and stay at or leave the station as the table
  says. `tilt` and `rise` must follow the prompt whose result they raise.
- `station` is allowed only on a card shot and must name an earlier prompt.
- One overview per video; the mark follows it and nothing follows the mark.
- A shot must last at least as long as its move.
- Each prompt needs exactly one `#st-<id>`, and each card exactly one `#c-<id>`, in `scenes.part`.
- Captions always sit in the top band in 9:16 and at the bottom in 16:9, so a shot with `band` fails.
- A beat must name an existing shot and fall inside it. A sound must name an existing beat and one of the three sounds.

## Scene markup and tokens

`scenes.part` holds one canvas clip and the end card clip.

- `#sc-canvas > #w-canvas > #pc-cam > #pc-world` is the camera rig. `#pc-cam` holds the perspective, and
  `#pc-world` is the floor that the kit moves.
- Inside `#pc-world`: `svg#pc-lines`, filled by the kit with one connector per station change; one `.pc-station`
  per prompt shot; one `.pc-card` per card shot.
- A station holds `.pc-prompt` with `.pc-text`, a `.pc-type[data-text]` span that the kit types, and a `.pc-caret`;
  the `.pc-tools` tray with its `.pc-send` button; and the `.pc-label` it shrinks into. The opening prompt uses
  `.pc-prompt.hero`: big type on the bare canvas, a black caret, no box, no tray.
- `#pc-mouse` is the pointer, drawn above the canvas in frame pixels.
- `#pc-mark` holds the caret, three `.pc-mdot` dots, the brand logo `#pc-logo`, the name `#pc-name`, the tagline
  `#pc-tag`, and the slogan pill `#pc-pill`.
- `#sc-ec` holds the glow dot `#pc-ecdot`, the line `#pc-ecline`, the name `#pc-ecname`, and the slogan label
  `#pc-eclabel`.

The kit places every station, card, and connector on the floor itself, from the shot list and the elements' sizes.
Do not position them in `scenes.part`. Positions inside a card, such as the phone frame beside a page, are local to
the card and are fine.

Card content classes: `.pc-title` and `.pc-sub` for a heading and a quiet line; `.pc-bar` for a browser bar;
`.pc-btn` for a black pill button; `.pc-badge` for the status badge on a corner; `.pc-row` for a list line;
`.pc-opts` and `.pc-opt` for options; `.pc-phone` for a phone frame; `.pc-sk` for a skeleton block that resolves;
`.pc-dialog` and `.pc-success` with `.pc-field` and `.pc-si` for the publish swap; `[data-stream]` for a
streamed reply.

`timeline.js` holds no tweens. It sets `window.PC_FX`, the list of effects inside the shots, and ends with the tail
pin `tl.set({}, {}, @@end@@);`. Each row is `[effect, selector, start, ...arguments]`, and every start is a beat
`@@t:<beat>@@`, optionally plus a short offset.

## Look

Promptcanvas is bright, flat, and quiet. A warm white floor, white cards on very soft shadows, near-black ink, one
teal accent for the connectors and focus, and black for the caret, the send button, buttons, and the slogan pill.
`theme.css` holds every size, radius, and shadow; `16x9/layout.css` overrides the sizes for the wide frame.

- Floor: `--paper`, plain by default. The floor reads as a surface only through the shadows and the perspective.
- Prompt box: `--surface` with a `--tray` bottom tray holding a file and an ideas tool and a round black send button.
- Cards: `--surface`, rounded, with a soft shadow cast down and to the right, standing up off the floor about their
  bottom edge.
- Connector: a thick teal `--accent` line in steps with rounded corners.
- Secondary text uses `--quiet`, ink mixed into the surface so it keeps contrast.
- Depth: perspective from a long lens, a depth-of-field blur that grows with floor distance from the framed point
  once the camera looks across the floor, and a directional motion blur on fast moves.
- Type: Be Vietnam Pro 600, 700, and 800, the subset woff2 files already in `assets/fonts/`. The reference uses a
  medium weight; the theme uses the bundled semibold instead.
- End card: a dark radial field in `--ec-dark` and `--ec-glow`, a glowing `--ec-dot` dot, a teal line, the name
  in `--ec-dot`, and the slogan in `--unread`.

### Colors and background

`look.json` sets every colour; `scripts/look.py` checks it on each build and `build.py` writes the CSS variables.

| `look.json` key | Drives |
|---|---|
| `palette.paper` | `--paper`, the canvas floor and the page |
| `palette.surface` | `--surface`, prompt boxes, cards, the pointer outline |
| `palette.ink` | `--ink`, text and lit caption words |
| `palette.on-ink` | `--on-ink`, text on black. Defaults to `surface`. |
| `palette.unread` | `--unread`, unread caption words, browser dots, the end-card label |
| `palette.accent` | `--accent`, connectors, the typing caret in a box, the selected option, the badge, the end-card glow |
| `palette.tray` | `--tray`, the prompt tray, bars, options, and skeleton blocks |
| `palette.shadow` | `--shadow`, the soft card shadow |
| `palette.mark` | `--mark`, the hero caret, send buttons, buttons, the pointer, the mark, and the slogan pill |
| `palette.ec-dark`, `palette.ec-glow` | The end-card field, edge and centre |
| `palette.ec-dot` | The end-card dot and name |
| `background` | As in cleanui: `dots`, `grid`, `gradient`, or `plain` |
| `caption.lit`, `caption.unlit` | Spoken and unread caption words |

The defaults were sampled from the reference frames; `research/theme-promptcanvas/SPEC.md` lists the timestamps.

## Motion grammar

There is one camera and one canvas. Every change of view is a camera move, not a cut, so the viewer keeps the map of
the canvas in mind. Pick the move by what the story does:

| Story step | Move |
|---|---|
| A request is answered at once | `tilt` the first time, `rise` after that |
| The assistant answers in steps at the same station: it asks, then works | `push` for the second card, `zoom` for a jump in kind |
| The next request, in the same thread | `travel` along the line, or `lift` for a fresh start |
| A sharp turn or a return to an earlier station | `whip` |
| The summary | `overview`, then `collapse` into the mark |

Every move starts on its shot's anchor word, so the picture lands on the word that names it. `camera.js` holds each
move's length, ease, and blur; the lengths were measured on the reference. A card shot drifts in slowly after its
move, and the overview drifts out and turns slowly; neither keeps going forever.

Inside a station the kit plays, with no rows needed in `PC_FX`: the typed prompt with its caret, the send press just
before the next shot, the prompt shrinking into its label, and the connector drawing during the move.

Effects in `PC_FX`, each a function in `motion.js`:

| Effect | Character | Kit function |
|---|---|---|
| `type` | Characters typed on, one frame pause at each space | `typeOn` |
| `stream` | Words of a reply fade in two at a time | `stream` |
| `choose` | An option lights with a teal ring | `choose` |
| `press` | A button dips and springs back | `press` |
| `cursor` | The pointer comes up from below the frame onto a button and clicks it | `cursorTo` and `press` |
| `resolve` | Grey skeleton blocks resolve one after another | `resolve` |
| `flip` | A phone frame flips in about its vertical axis from the right | `flipIn` |
| `pop`, `badge`, `dialog` | A quick pop with a small scale-up | `pop` |
| `success` | The dialog fades, success items rise in one after another | `success` |
| `stack` | A second card slides on from the lower right out of a blur | `stackIn` |
| `show` | Fades in while it rises a short way | `show` |
| `pill` | The slogan pill resolves from a grey blur to sharp black | `pillIn` |

The mark and the end card play from the shot list alone: `caretToMark`, `wordmark`, and `endCard`.

### Seams and the seam checks

`seam-stamp` and `seam-gate` model a cut between two HyperFrames clips. A world-camera move inside one clip is not
such a cut, so promptcanvas adapts:

- The ledger has one seam, `canvas->ec`, a `hard` cut with no swoosh. It is stamped and gated as usual.
- The camera moves are listed in the ledger under `shots` for review tools, and they are not stamped.
- The whip and zoom swooshes are ledger `cues` that `build.py` adds at each such shot's start, so `add-sfx.py`
  places them as it places beat sounds.
- Each move's continuity is the kit's job: the pose is continuous across every shot boundary, because each move
  starts from where the previous shot's pose is at that moment.

## Composition

- The framed point of a shot sits under the caption band in 9:16 and above the subtitles in 16:9. The kit frames a
  card so its label stays visible below it.
- 9:16 stations climb the canvas and alternate left and right of the centre line; 16:9 stations run across it. The
  kit spaces them so a neighbour never reaches the caption band.
- Keep prompts short: a single line of the prompt box, a few words. Labels are shorter still, a noun phrase.
- A card holds one idea: a page, a question with options, a reply, an order page, a publish dialog. Draw it with the
  card classes; never put a third-party screenshot on a card.
- The floor label must read at the oblique angle. Its size is set so it stays above the text floor in a card shot;
  see Contracts. In the overview it is smaller, as texture.
- The mark, the tagline, and the pill stack on the centre line. The pill carries the slogan, not a call to action.

## 16:9 format

Build with `--format 16x9` for a 1920 x 1080 video. `16x9/layout.css` sets the wide frame and the card and prompt
sizes, and `frame.js` gives the kit the frame size, so the layout and the camera follow it. Captions become one plain
subtitle line at the bottom. The mark and the end card are centred. The safe zone and the subtitle line are in Contracts.

## Patterns and where the kit uses them

The patterns come from `research/theme-promptcanvas/SHOTS.md`, section 8.

| Pattern | Kit part | Used in the sample |
|---|---|---|
| P01 typed prompt | `typeOn`, `caret` | every prompt, and the publish name |
| P02 tilt-up reveal | `tilt` | hookres |
| P03 result rises | `rise` | planres, orderres |
| P04 prompt to label | `toLabel` | every prompt |
| P05 connector draw | `#pc-lines`, `drawLine` | every station change |
| P06 travel along line | `travel` | order |
| P07 push-up stack | `push` | size |
| P08 zoom-through | `zoom` | menures |
| P09 whip | `whip` | plan, live |
| P10 lift | `lift` | menu |
| P11 streamed reply | `stream` | planres |
| P12 option highlight | `choose` | size |
| P13 cursor approach and click | `cursorTo` | planres, live |
| P14 skeleton resolve | `resolve` | orderres |
| P15 device flip-in | `flipIn` | orderres |
| P16 dialog pop and success swap | `pop`, `success` | live |
| P17 badge pop | `pop` as `badge` | hookres |
| P18 stack card | `stackIn` | hookres |
| P19 pull-out to overview | `overview` | board |
| P20 collapse to caret | `collapse` | mark |
| P21 caret to mark | `caretToMark` | mark |
| P22 wordmark type-on | `wordmark` | mark, end card |
| P23 pill resolve | `pillIn` | mark |
| P24 drift push-in | `DRIFT` in `camera.js` | every card shot |
| P25 depth of field | the `dof` blur in `index.js` | every card shot and the overview |
| P26 floor shadow | `.pc-card` and `.pc-prompt` shadow | every card |
| P27 dark end card | `endCard` | end card |

P28, the music bed swelling in pauses, is a mixing pattern; see the sound map. The reference's own mark is not
cloned: `caretToMark` gathers three dots into a cluster, or fades to the brand logo when the project has one.

## Sound map

| Sound | Use | Level |
|---|---|---|
| `thud` | start of the video, added by `add-sfx.py` | house default |
| `swoosh` | the start of each `whip` and `zoom` shot only | house default |
| `pop` | badge and pill beats | `G_POP` |
| `laser` | a choice and each click | `G_LASER` |
| `click` | reserved | `G_CLICK` |

The cut into the end card is silent. The sample's beat sounds are the rows in `cues.json` `sfx`.

Music: the project's `bed.mp3` under the voice. The reference bed swells in the pauses and at the big moves; set the
bed level with `references/audio-mix.md`. No reference music, sound, or voice ships with the theme.

## Original assets and what promptcanvas does not use

Every element is drawn in CSS and inline SVG: the prompt box, the cards, the phone frame, the pointer, the connector,
the mark dots, and the end card. Icons are the Lucide set already in the template. Fonts are the bundled Be Vietnam Pro.

Not used: the reference's product names, logo, screenshots, UI copy, script, voice, music, sound effects, or credit.
The sample's bakery, its name, and its copy are original.

## Contracts

Values that code or a check enforces, or that the agent must pass exactly.

| Value | Meaning | Enforced by |
|---|---|---|
| 1080 x 1920 | 9:16 frame | `build.py` `FORMATS`; `theme.css` `html, body` and `#root` |
| 1920 x 1080 | 16:9 frame | `build.py` `FORMATS`; `16x9/layout.css`; `promptcanvas-build-test.py` `test_page_is_1920x1080_with_plain_subtitles` |
| caption box y 290 to 450, left 192 px, right 192 px | 9:16 caption band; no shot may set `band` | `theme.css` `.kc`; `build.py` `invalid band` |
| `maxu` 6, `maxc` 20, sticky | Caption units and characters per line in 9:16 | `karaoke.py` promptcanvas settings |
| framed point 45% down the frame | Where a shot's target sits | `camera.js` `VIEW_Y`; `theme.css` `#pc-world` |
| floor rotateX 50 deg in a card shot | The oblique view: the camera looks 40 degrees down | `camera.js` `OBLIQUE` |
| perspective twice the long frame side | The long-lens feel | `camera.js` `PERSPECTIVE` |
| move lengths in frames at 30 fps: `tilt` 24, `rise` 15, `push` 11, `zoom` 11, `whip` 14, `lift` 13, `travel` 22, `overview` 28, `collapse` 15 | Measured on the reference | `build.py` `PC_IN`; `camera.js` `SEAM_EASE` |
| floor label at least 40 px tall on screen in a card shot | The label must read at the oblique angle; the sample measures 67 px | `theme.css` `.pc-label`; `npm run check` rendered text size |
| 72px / 600 | Floor label `.pc-label` | `theme.css` |
| 76px / 600; 150px in the hero | Prompt text `.pc-text` | `theme.css` |
| 44px | Card body text floor | style.md section 3; `theme.css` `.pc-card` |
| 40px | No text below it, except the watermark | `lint.py` `MIN_FONT` warns; `npm run check` |
| 9:16 safe zone: from 288 to 1248 px down and 120 to 888 px across | Words and key items in a held shot stay inside it | `npm run check`, `outside_safe_zone` |
| x 160 to 1760, y 80 to 900 | 16:9 safe zone | style.md section 10; `16x9/layout.css` |
| y 960 to 1024, bottom 56 px, 44 px text | 16:9 subtitle line | `karaoke.py` `SUBTITLES`; `16x9/layout.css` `.kc` and `.kin` |
| `@@shots@@` | Exactly once, in `stage.part` | `build.py` assert |
| `tl.set({}, {}, @@end@@);` | Exactly one tail pin, at the end of `timeline.js` | `karaoke.py` |
| `#st-<id>`, `#c-<id>` | Exactly one per prompt and per card shot | `build.py` `missing shot element` |
| `PC_FX` row `[effect, selector, start, ...args]` | Effects inside the shots; an unknown effect throws | `index.js` `render` |
| `mount({shots, ec, fxList})` returns `render(t)` | The kit entry; `stage.part` calls `render` on every `hf-seek` | `index.js` |
| no `Math.random`, `Date`, `performance`, timers, or network in the kit, `timeline.js`, or `stage.part` | Frames depend only on time | `build.py` banned-API check |
| ledger seam `canvas->ec`: `type` `hard`, `swoosh` false | The only stamped seam | `build.py`; `promptcanvas-build-test.py` |
| swoosh cue at each `whip` and `zoom` shot start | No swoosh on other moves | `build.py` `PC_IN`; `promptcanvas-build-test.py` |
| end card start | The later of the last shot start plus 2.50 s and the last spoken syllable plus 0.30 s | `build.py` `resolve_cleanui` |
| colour value | `#RRGGBB`, or the name of a palette role | `scripts/look.py` |

## Checks

```bash
python3 tests/guide-style-check.py skills/scene-flow/references/themes/promptcanvas.md
bash tests/theme-fixture.sh /tmp/sf-promptcanvas --theme promptcanvas
python3 tests/promptcanvas-build-test.py
```

The fixture's voice is 45.60 s for the 112-word sample script. Its hash is set in `.github/workflows/ci.yml`, in
the promptcanvas fixture hash step. Snapshot the sample before any render with
`npx --yes hyperframes@0.9.84 snapshot --at <times> -o snapshots/<name> .` and check the middle of each move, each
card shot after its move, the overview, the mark, and the end card. In a held shot, no caption may overlap a card.

## Open items and mismatches

- Type weight: semibold instead of the reference's medium, because only the bundled weights are used.
- Overview labels are smaller than the text floor while the camera is pulled out; they are texture there.
- The overview's drift and turn settle after a few seconds instead of running on, so a long overview does not spin.
- The badge text is ink on teal, not white, for contrast.
- The `ask` card's content sits lower than in the reference so the options clear the caption band.
- The reference's ding on results has no licensed match; results use `pop`.
- Frame-exact repeat renders: two renders of the same build differ by a few grey levels in some frames of the
  camera moves, above 54 dB PSNR. They still differ with every blur turned off, and two toon3d renders differ the
  same way, so the cause is the browser's raster of 3D-transformed layers, not the kit's time logic.
