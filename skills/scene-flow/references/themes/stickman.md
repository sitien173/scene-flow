# Stickman theme

Stickman is a flat 2D look for everyday explainers. A plain warm page carries one stick figure, a small dog, and
a few props: a phone, a cup, a hand, a pair of eyes, and a book. Every drawing is SVG made in code by the kit,
so there is no image file and no WebGL. Text on screen is the caption only.
Captions sit in the top band, or in the mid band on the scenes that set it. Spoken words turn ink and stay ink,
unread words are grey. Select it with `--theme stickman` when creating a project. Add `--format 16x9` for a
16:9 video; see "16:9 layout".

The drawings are ported from the B5 character explainer of kaomei/stickman-video-director, under the MIT License.
The license travels with the kit as `assets/stickman/LICENSE`.

## Create and build a project

```bash
python3 "<skill>/scripts/new-project.py" "<folder>" --name "Tên video" --voice "<recording>" --theme stickman
cd "<folder>"
```

The project root gets `cues.json`, `look.json`, and the sample `SCRIPT.md`, which is about putting the phone
down in the morning. The kit is copied to `assets/stickman/`. The alignment, caption, seam, and sound steps
are the standard ones in `scripts/make.sh`.

## `cues.json`, seams, and bands

Stickman reads `cues.json` with the same code and rules as cleanui: scenes with `in` kinds `slide`, `fade`, and
`cut`, an optional `band` of `top` or `mid`, beats named `<scene>-<what>` that must sit inside their scene, and
`sfx` rows naming a beat and one of `pop`, `laser`, `click`. Read the `cues.json` structure section of
[cleanui.md](cleanui.md) for the full table and the errors `build.py` raises. Like cleanui, stickman plays a
swoosh only on hard cuts; see [the cleanui rule](cleanui.md#theme-rule-swoosh-only-on-hard-cuts). The exact
field values are under "Contracts".

## 16:9 layout

`new-project.py ... --theme stickman --format 16x9` copies `themes/stickman/16x9/` over the theme: `layout.css`,
which `build.py` adds after the theme CSS, and a 16:9 `scenes.part` with the sample drawings placed for the
wide frame. Read [style.md §10](../style.md#10-formats) first. In 16:9, plain subtitles at the bottom replace the
caption bands, so scenes take no `band`. The frame, safe area, and subtitle values are under "Contracts".

## Drawings and scene markup

Each scene in `scenes.part` is a `div.scene.clip` with id `sc-<id>`, a wrapper `#w-<id>`, and
`@@start:<id>@@` and `@@dur:<id>@@` tokens. A drawing is an empty `svg.art` slot that names a kit drawing in
`data-art` and its options as JSON in `data-opts`:

```html
<svg class="art" id="hook-man" data-art="figure" data-opts='{"pose":"stand","look":1}' aria-hidden="true"
     style="left:…; top:…; width:…; height:…;"></svg>
```

`.art` is absolutely placed, so each slot carries its own `left`, `top`, `width`, and `height` in its style.
`timeline.js` calls `SK.fill(document)` first. The kit draws each slot once and sets its `viewBox` from the
drawing's bounds. Size each slot to the drawing's aspect ratio, or the drawing is letterboxed in its box.
`tests/stickman-build-test.py` checks every slot in the sample.

| `data-art` | What it draws | Options |
|---|---|---|
| `figure` | the stick figure, standing, seated, or seated and reading a book | `pose`, `look`, `expression` |
| `dog` | the dog, ready, mid-jump, landed, or lying down | `pose`, `tail`, `blink` |
| `lapPose` | a seated figure with the dog on its lap | `dogPose`, `look`, `expression`, `tail`, `book` |
| `pawContact` | a close-up of a paw touching a forearm and hand | `book` |
| `phone` | a phone, dark or with the red notification screen | `lit` |
| `cup` | a cup, full of coffee or empty | `filled` |
| `hand` | a forearm and open hand reaching from the left | `short` |
| `eyes` | a close-up pair of eyes | `look` |
| `book` | an open red book | none |

The defaults, allowed values, and aspect ratios are under "Contracts". To measure a drawing, run
`node -e "global.window={};require('./assets/stickman/kit.js');console.log(window.SK.dog({pose:'rest'}).bounds)"`
in the project.

## Look

`look.json` sets the page and caption colours, as in cleanui. `build.py` writes each palette role as a CSS
variable: `--paper` is the page, `--ink` is the desk line, the caption's read words, and the end card text,
`--caption-unlit` colours unread words, and `surface`, `on-ink`, `unread`, and `accent` are the remaining
roles. The `background` kind (`dots`, `grid`, `gradient`, `plain`) draws `#bg`. The sample uses a plain page.

- **Shapes.** Every drawing is a whole cel: a white fill inside a heavy ink outline with round caps and joins.
  The figure is a round head on a single-stroke body and limbs. The dog is one joined silhouette with a tan ear
  and patch. Red is the only accent, on the lit phone screen and the book.
- **Colour source.** The drawings keep the kit's own ink, white, red, coffee, and tan in `assets/stickman/kit.js`.
  The sample `look.json` repeats the same ink, paper, and red, so the page and the drawings agree. `look.json`
  does not recolour the drawings.
- **Depth.** None. There are no shadows, gradients on drawings, or 3D. Overlap and size carry what is in front.
- **Surface.** A plain warm page. One ink `.desk` line across the frame gives a scene a floor or table edge.
- **Density.** One figure or one close-up per scene, with one to three props. No labels, icons, or text panels.
  The caption is the only text until the end card.
- **Type.** The theme font is Be Vietnam Pro through `--font`. Captions are bold, centred, and set in `.kc` and
  `.kin`; each word is a `.kw` with its unread layer `.kb`. The end card uses `#ec-logo`, an extra-bold
  `#ec-brand`, and a semibold `#ec-slogan`.

## Motion grammar

All motion is 2D and runs on the GSAP timeline. There is no camera move: a scene's wrapper moves only during a
seam. Every beat time is a recorded anchor word from `cues.json`, written into `timeline.js` as `@@t:<beat>@@`.

Seams, set per scene by the `in` field of `cues.json`:

| Seam | Character | Use it for | Made by |
|---|---|---|---|
| `slide` | the old scene slides left and blurs out fast; the new one arrives blurred and clears with a soft settle | the next step in the same story thread | `build.py` `CLEANUI_IN`, `seam-stamp`, blur tweens in the `SLIDES` block of `timeline.js` |
| `fade` | a blur-free dissolve; the ledger names it `dissolve` | a shift in time or mood, as the sample does for the dog | `CLEANUI_IN`, opacity tweens in `SLIDES` |
| `cut` | a hard cut with a swoosh | a jolt or a jump to a close-up, as the sample does for the eyes | `CLEANUI_IN`, a `hard` ledger row |

The cut into the end card is always a hard cut.

Entries and accents, from `parts/script.js`, each placed on its beat:

- `pop`: an object appears with a springy scale-up overshoot. Use it when a prop arrives on its word.
- `show`: an object rises a short way and fades in with a soft settle. Use it for a calmer arrival.
- `bump`: a quick pulse up and a springy return. Use it for contact, as when the hand meets the cup, or to mark
  a settled pose.
- `gone`: a short fade out. Use it to clear a prop.

Patterns in the sample `timeline.js`, built from plain `x`, `y`, `rotation`, `scale`, and `autoAlpha` tweens:

- **Pose swap.** Draw both poses in two slots at the same place, and switch them with `tl.set` on the beat, as
  the sample does for the eyes and the dog. Drawings never morph between poses.
- **Screen light.** Lay the lit phone over the dark one and fade it in quickly on its word.
- **Blink open.** The eyes open from a thin line by scaling `scaleY` up from the centre.
- **Reach.** The hand slides in from the frame edge with a fast start and a soft stop.
- **Jump.** The dog flies in on an arc with a little rotation, then the landing pose replaces it with a `bump`.
- **Step back.** A prop fades to partial opacity so the main drawing takes the focus.

Captions light word by word: a word turns ink as it is spoken and stays ink. `karaoke.py` writes them; the
caption band moves to the scene's `band` at each scene start.

## Composition

- **One subject.** Each scene shows one idea. The drawing that carries it, the figure, the dog, or a close-up,
  gets the largest area. Props are smaller and sit beside or below it.
- **Centre the group.** Centre the whole group of drawings on the frame's vertical centre line, not each drawing.
  Balance a figure on one side with its prop on the other.
- **Fill the content band.** In 9:16 the drawings fill the space below a `top` caption band. When a scene sets
  `band` to `mid`, place the drawings above and below the caption. Leave the bottom of the frame clear.
- **Close-ups fill the width.** A close-up such as `eyes`, `hand`, or `pawContact` spans most of the frame
  width. A hand or arm may bleed in from the frame edge; the slot may start outside the frame.
- **Scale by the slot.** A drawing scales with its slot. Change width and height together at the drawing's aspect
  ratio, and never stretch a drawing to fill a box.
- **Ground the scene.** Put a `.desk` line under objects that rest on a table, and stand props on it.
- **Shared place for swaps.** Two slots of a pose swap share one box, so the swap reads as one drawing changing.
- **No flex row.** `.art` and `.desk` are absolutely placed. This theme has no row or grid class, so place each
  slot with its own style.
- **16:9.** The same rules hold. Spread the group across the wide content area, scale drawings to fit its height,
  and keep the subtitle line clear.
- **End card.** `#ec-logo`, `#ec-brand`, and `#ec-slogan` are centred by `theme.css` and `16x9/layout.css`.
  Fill the `@@logo@@`, `@@brand@@`, and `@@slogan@@` tokens and leave the placement to the CSS.

## Sound map

Sounds come from the files the storyboard picked, in `assets/audio/`. The sample cues `thud` at the start, a `swoosh` on the hard cut into `eyes` and
on the cut into the end card, and a `pop` on four beats: the phone lighting up, the eyes looking down, the dog
landing, and the book. `cues.json` `sfx` is the source of truth. Music is the project's bed under the voice.

## Determinism

Frames depend only on seek time. `build.py` scans `assets/stickman/kit.js` and `parts/timeline.js` for the same
banned APIs as neon3d's vignettes, such as `Math.random`, `Date`, `requestAnimationFrame`, timers, and network
calls, and fails the build on a match. The kit draws each slot once at load, and all motion is on the timeline.

## Contracts

| Value | Meaning | Enforced by |
|---|---|---|
| 1080 x 1920 | the 9:16 frame | `theme.css` `html, body, #root`; style.md §10 |
| 1920 x 1080 | the 16:9 frame | `16x9/layout.css`; `stickman-build-test.py` `test_page_is_1920x1080_with_plain_subtitles` |
| `band`: `top` or `mid`, default `top` | 9:16 caption band per scene | `build.py` `resolve_cleanui` |
| `top` = y 290, left 192 px, right 192 px; `mid` = y 980, left 120 px, right 300 px | the caption box's top edge and sides in each band, set at each scene start; the top box spans x 192 to 888, the mid box x 120 to 780 inside the narrower safe zone below 840 px | `build.py` `CLEANUI_BANDS`, the `BANDS` block of `timeline.js` |
| caption box: 160 px high | 9:16 caption area | `theme.css` `.kc` |
| caption 54 px / 700, at most 6 words or 20 characters a window | 9:16 caption type and length; above the style.md §3 body floor of 44 px / 600 | `theme.css` `.kin`; `karaoke.py` `THEME_SETTINGS["stickman"]` |
| no `band` in 16:9 | 16:9 subtitles always sit at the bottom | `build.py` `resolve_cleanui` rejects a `band` |
| 9:16 safe zone: from 288 to 1248 px down and 120 to 888 px across, narrowing to 780 px below 840 px where TikTok's action rail widens | Every word and key item stays inside it; outside it goes only texture or decoration. | `npm run check`, `outside_safe_zone`; the hyperframes skill's `references/types/vertical.md`, "The platform's own UI" |
| x 160 to 1760, y 80 to 900 | 16:9 safe area for drawings; a hand or arm may enter from the frame edge | style.md section 10; no automated check |
| one line, at most 56 characters, white 44 px / 600 on a dark box, bottom 56 px, so about y 960 to 1024 | 16:9 subtitle line, no word lighting; meets the style.md §3 body floor | `karaoke.py` `SUBTITLES`; `16x9/layout.css` `.kc`, `.kin`; `stickman-build-test.py` checks there is no `.kw` |
| scene `id`: lowercase letters and digits, unique, not `ec` | scene names | `build.py` `resolve_cleanui` |
| first scene has no `in` or `at`; later scenes need `in` and `at` = {sentence, word}, in time order | scene starts | `build.py` `resolve_cleanui` |
| `in`: `slide`, `fade`, `cut` | seam kind; only `cut` plays a swoosh | `build.py` `CLEANUI_IN`; `stickman-build-test.py` `test_valid_build_writes_seams_and_cues` |
| beat name `<scene>-<what>`, anchor inside its scene | beat times read as `@@t:<beat>@@` | `build.py` `resolve_cleanui`; `stickman-build-test.py` `test_rejects_beat_outside_its_scene` |
| `sfx` row: `beat` and `sound` of `pop`, `laser`, `click` | beat sounds | `build.py` `CLEANUI_SOUNDS` |
| `look.json` palette roles `paper`, `surface`, `ink`, `on-ink`, `unread`, `accent`; caption `lit`, `unlit` | the look; each is #RRGGBB or a role name | `scripts/look.py` |
| `SK.fill(root)` | draws each `svg[data-art]` once, sets `viewBox` unless one is set, throws on an unknown `data-art` | `assets/stickman/kit.js`; first call in `timeline.js` |
| `figure` {`pose`: `stand` \| `seat` \| `read` = `stand`, `look` = 0, `expression` = `smile` or `surprise`} | aspect stand 0.690, seat and read 0.829; `look` shifts the pupils sideways, -1 to 1 | `kit.js` `figure` throws on another pose |
| `dog` {`pose`: `ready` \| `air` \| `land` \| `rest` = `ready`, `tail` = 0, `blink` = false} | aspect 1.631, rest 2.432; `tail` is a wag angle | `kit.js` `dog` throws on another pose |
| `lapPose` {`dogPose` = `land`, `look` = 1, `expression` = `smile`, `book` = false, `tail` = 0} | aspect 0.829 | `kit.js` `lapPose` |
| `pawContact` {`book` = false} | aspect 1.847 | `kit.js` `pawContact` |
| `phone` {`lit` = true}, `cup` {`filled` = true}, `hand` {`short` = false}, `eyes` {`look` = 0}, `book` | aspect phone 0.619, cup 1.190, hand 2.431, short hand 1.514, eyes 3.127, book 1.293 | `kit.js` `FACTORIES` |
| slot width / height = drawing aspect, within 0.01 | no letterboxing | `stickman-build-test.py` `test_every_art_slot_draws_and_keeps_its_aspect`, sample slots only |
| `pop(sel, t, d = 0.5, s = 0.7)`, `show(sel, t, d = 0.5, y = 36)`, `bump(sel, t, k, base = 1)`, `gone(sel, t, d = 0.25)` | entry and accent helpers | `template/parts/script.js` |
| no `Math.random`, `Date`, `performance`, `requestAnimationFrame`, timers, or network calls | determinism | `build.py` `NEON_BANNED` scan; `stickman-build-test.py` `test_rejects_real_time_api_in_timeline` |

## Checks

```bash
python3 tests/stickman-build-test.py
bash tests/theme-fixture.sh /tmp/sf-check-stickman --theme stickman | tail -1
```

The fixture hash is in `.github/workflows/ci.yml`. Then take snapshots as in [verification.md](../verification.md).

## Open items

- Only the B5 explainer drawings are ported. Other upstream styles are not part of the theme.
- The drawings use the kit's fixed colours, so a dark page needs new drawing colours in the kit.
- For stickman videos made with a video model, use the [clips](clips.md) theme.
