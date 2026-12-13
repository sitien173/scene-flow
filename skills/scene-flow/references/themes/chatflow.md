# Chatflow theme

Chatflow is a bright product film for an AI assistant or a SaaS tool. Everything sits on a white page with a soft grey
glow behind it. Short titles slide and rise in; a cursor drags a cable between two cards; wired diagram cards light up
and carry packets; a chat app takes a dropped file, a typed request, and a streamed reply; skeleton cells resolve into
check cards; a checklist ticks down a scrolling list; a counter fills its ring; dashboard panels stagger in. Between
them a dark panel wipes over the page for kinetic lines in white, and an iris opens the light page again. The video ends
on a hard cut to a dark end card with a pill whose edge light runs around it. Select it with `--theme chatflow` when
creating a project. Everything is DOM, SVG, and CSS drawn by the kit from the seek time; there is no WebGL.

The sample `SCRIPT.md` is an original script about an invented assistant, Kova, that connects to a shop's apps,
reads a stock file, checks orders, and reports on a dashboard. The reference video's product, wording, logos, and
audio are not reused.

## Create and build a project

```bash
python3 "<skill>/scripts/new-project.py" "<folder>" --name "Tên video" --voice "<recording>" --theme chatflow
cd "<folder>"
```

The project root gets `cues.json`, `look.json`, and the sample `SCRIPT.md`. `assets/chatflow/kit/` holds the
seam, camera, pointer, and effect code. The alignment, caption, seam, and sound steps are the standard ones in
`scripts/make.sh`. Add `--format 16x9` for a YouTube frame; see "16:9 format".

## `cues.json` structure

`cues.json` has the same three keys as cleanui: `scenes`, `beats`, and `sfx`. Every time is an anchor, a sentence
number and a word, resolved against `syl-times.json` by `build.py`.

Each `scenes` row is a **shot**. HyperFrames sees two clips, the canvas `#sc-canvas` and the end card `#sc-ec`.
`build.py` writes the shot list into `stage.part` through `@@shots@@` and into `ledger.json` under `shots`.

| Key | Meaning |
|---|---|
| `scenes` | Ordered shot list. Each row has `id` and `kind`. The first shot starts at 0 and has no `in` or `at`. Every later shot needs `in` and `at`. |
| `beats` | Named anchor words that drive the effects in `timeline.js`. The name is `<shot>-<what>` and the anchor must sit inside its shot. |
| `sfx` | Sound per beat. Each row names a beat and one of `pop`, `laser`, `click`. |

Shot `kind`:

| `kind` | What it shows | Element in `scenes.part` |
|---|---|---|
| `title` | A headline and a sub line on the white page, or a product tile | `.cf-shot#s-<id>` with `.cf-hero` |
| `diagram` | Node cards joined by elbow wires, cables, and packets | `.cf-shot#s-<id>` with `.cf-node` cards and an `svg.cf-wires` |
| `app` | A white app card: a chat, a check sheet, a checklist, a meter, or a dashboard | `.cf-shot#s-<id>` with `.cf-app`, `.cf-sheet`, `.cf-list`, `.cf-meter`, or `.cf-stats` |
| `kinetic` | The dark glowing panel with white kinetic words; usable mid-video and as the closing line | `.cf-shot.cf-kinetic#s-<id>` with `.cf-kin` lines |

Shot `in`, the seam into the shot, from `CHATFLOW_IN` in `build.py`. Durations are measured frame counts at 30 fps:

| `in` | Seam | Swoosh |
|---|---|---|
| `fade` | A short crossfade | no |
| `slide` | The new shot slides in from the right and sharpens from a blur | yes |
| `rise` | The old shot lifts and blurs away; the new one rises from below out of a blur | yes |
| `morph` | The old shot greys and fades; elements with the same `data-morph` key fly from their old place to their new one | yes |
| `zoom` | The new shot opens out of the old shot's `.cf-zoom` element, a container expand; follows a `diagram` or `app` | no |
| `push` | The camera flies into the old shot, which blurs and fades; the new one arrives from further back | yes |
| `pull` | The camera backs out of the old shot; the new one arrives from close | no |
| `whip` | Both shots travel one frame width sideways under a blur that peaks mid-move | yes |
| `pan` | The same sideways travel, slower, with a light blur and a slight push into the new shot | no |
| `wipe` | The old shot drifts left and blurs; the dark panel slides over it with a soft leading edge; opens a `kinetic` shot | yes |
| `iris` | A circle opens from a dot on a soft ease in and out onto a light shot; follows a `kinetic` shot | no |
| `cut` | A hard cut | no |

The end card always follows the last shot: the last shot blurs for a few frames, then a hard cut to the dark card,
where the pill blurs in and rises, its edge light starts to run, and the slogan fades in. The cut is silent.
`build.py` sets its time.

Rules that `build.py` enforces with an error:

- Shot ids are lowercase letters or digits, unique, and not `ec`. Shot start times are strictly increasing.
- `kind` must be one of the four kinds above (`invalid kind`).
- `wipe` opens a `kinetic` shot; `iris` opens a light shot out of a `kinetic` one; `zoom` follows a `diagram` or
  an `app` shot (`invalid in`).
- A shot must last at least as long as its seam (`shot too short`).
- Captions have one place per format, so a shot with `band` fails (`invalid band`).
- A beat must name an existing shot and fall inside it. A sound must name an existing beat and one of the three sounds.

## Scene markup and tokens

`scenes.part` holds the canvas clip and the end card clip.

- `#sc-canvas > #w-canvas` holds one `.cf-shot` layer per shot. Each layer holds a `.cf-cam` wrapper, which a
  `cam` row moves. The kit places each layer; do not move a `.cf-shot` in `scenes.part`.
- Title tokens: `.cf-hero` with `.cf-h1` and `.cf-h2`; `.cf-under` for a sub line below; `.cf-tile` for a product
  tile.
- Diagram tokens: `.cf-node` cards, with `.cf-src` for a source, `.cf-hub` for the centre, `.cf-big` for a large
  card, and `.cf-sup` for a side card; `.cf-status` for the dot a cable lights; `.cf-port` for a socket;
  `svg.cf-wires` with `<path data-from data-to>` per wire; `svg` with `.cf-cable` and `.cf-plug` for a cable;
  `.cf-chip` for a status chip; `.cf-cursor` with a `.cf-ring` for the pointer.
- App tokens: `.cf-app` with `.cf-bar` and `.cf-body`; `.cf-welcome`; `.cf-composer` with `.cf-field`,
  `.cf-typed`, `.cf-ph` and `.cf-send`; `.cf-file` and `.cf-file.cf-mini.cf-attach` for a dropped file;
  `.cf-user` and `.cf-reply` for the bubbles; `.cf-sheet > .cf-grid > .cf-cell` with `.cf-skel` and `.cf-card`
  for check cards; `.cf-list > .cf-view > .cf-row` with `.cf-tick` for a checklist; `.cf-meter` with
  `.cf-ringsvg`, `.cf-arc`, and `.cf-count`; `.cf-stats > .cf-stat` and `.cf-lines > .cf-line` for a dashboard.
- Kinetic tokens: `.cf-kin` for a line, `.cf-big-word.cf-lit` for the one big word, `.cf-type` for a typed line, and
  `.cf-ink` for the dark-on-light copy that the iris reveals.
- Give a shared element the same `data-morph` key in both shots of a `morph` seam. Give the element a `zoom` grows
  out of the class `.cf-zoom`.
- Set `data-captions="off"` on a shot to hide the captions over it; kinetic shots hide them already.
- `#sc-ec` holds `#ec-pill` with `#ec-edge` and the brand, and `#ec-slogan`.
- Icons come from the `i-*` symbols in `head.part`.

`timeline.js` sets `window.CF_FX`, one row per effect: `[effect, selector, start, ...params]`. Each start is a
`@@t:<beat>@@` token from `cues.json` beats. `cam` and `cursor` rows on one element chain: each starts from where
the one before it ended. `tl.set({}, {}, @@end@@);` stays the last line.

## Look

Flat, clean UI on white. Cards are white with a thin grey border, large rounded corners, and a soft drop shadow. Text is
black in Be Vietnam Pro, heavy for headlines and medium for UI text. The one accent is a mint green for live states,
ticks, and the cursor ring; a teal and a blue mark keys and links. The background is the page white with a soft grey
blob glow from `look.json` `background`. The kinetic panel is near-black with a faint glow; its words are white and
the unread ones grey. Counters use tabular figures. Colours are the roles in `look.json` `palette`; change a role
there, not in `theme.css`.

## Motion grammar

- Elements arrive with a short expo or cubic ease-out and a small blur that clears as they land; they rarely bounce.
  The only overshoot is `pop`.
- The camera holds still on a shot, then makes one focused move: a push onto a node, a centred push on a dashboard.
- Seams carry the energy: fast slides, rises, and pushes inside a section, a whip or a pan between sections, a wipe to
  the dark panel for a statement, an iris back to the page.
- Pointer actions read as human: the cursor eases to its target, presses with a small squash and a mint ring, then the
  target reacts on the next frames.
- Text types at a steady rate, streams by line, or lights word by word on the kinetic panel.

## Composition

One idea per shot, centred in the content box from `kit/layout.js` `BOX`. Diagrams read top to bottom in 9:16 and
left to right in 16:9. App cards fill most of the frame width. Leave the caption band clear: in 9:16 it sits above the
content, in 16:9 at the bottom. Kinetic lines centre on the panel, with one big word at most.

## 16:9 format

`--format 16x9` sets a wide frame and loads `16x9/layout.css` after `theme.css`. Diagrams lay out sideways, apps
sit in a wide card, kinetic lines grow, and captions become plain subtitles at the bottom per style.md section 10. The
kit reads the frame size from `kit/frame.js`, so seams and the camera scale with it. Watermarks sit in the corners and
the end card stays centred.

## Patterns and where the kit uses them

| Pattern | Kit function | Row or markup |
|---|---|---|
| Slide in, rise in, fade out, rise out, blur in, blur out | `TEXT.slidein`, `TEXT.risein`, `TEXT.fadeout`, `TEXT.riseout`, `TEXT.blurin`, `TEXT.blurout` | `["risein", sel, t]` |
| Pop with overshoot | `TEXT.pop` | `["pop", sel, t]` |
| Typed line with a caret | `TEXT.type` | `["type", sel, t, cps]` |
| Streamed reply | `TEXT.stream` | `["stream", sel, t, seconds]` |
| Kinetic words lit one by one | `TEXT.words` | `["words", sel, t, frames]` |
| One big word that swaps in and out | `TEXT.swap` | `["swap", sel, t, outSel, t1]` |
| Camera push or pan inside a shot | `camera` | `["cam", sel, t, zoom, target or null, frames, blur]` |
| Cursor walk and press | `cursor` | `["cursor", sel, t, target, frames, press]` |
| Cable drag and snap | `POINTER.cable` | `["cable", sel, t, fromSel, toSel]` |
| File drop onto a target | `POINTER.drop` | `["drop", sel, t, toSel]` |
| Elbow wires drawing | `DIAGRAM.draw` | `["draw", svgSel, t]` |
| Packets along the wires | `DIAGRAM.packets` | `["packets", svgSel, t, period]` |
| Connectors on a dashboard | `DIAGRAM.connect` | `["connect", svgSel, t]` |
| Focus on one node while the rest dims | `DIAGRAM.focus` | `["focus", sel, t]` |
| Send: press, clear, composer drops, bubble appears | `APP.send` | `["send", composerSel, t]` |
| Skeleton cells into check cards | `APP.checks` | `["checks", gridSel, t]` |
| Checklist ticks | `APP.checklist` | `["checklist", listSel, t]` |
| Counter with a ring | `APP.count` | `["count", sel, t, to, from, suffix]` |
| Auto-scroll | `APP.scroll` | `["scroll", viewSel, t]` |
| Panel stagger | `APP.panels` | `["panels", sel, t]` |
| Seams | `SEAMS` in `kit/shots.js`; morph, zoom, and iris in `kit/index.js` `seam` | `cues.json` `in` |
| End card blur cut, pill, edge light | `endCard` in `kit/endcard.js` | automatic |
| Captions hidden on kinetic shots | `captions` in `kit/endcard.js` | automatic, or `data-captions="off"` |

## Captions

In 9:16 captions follow the cleanui convention: one sticky line in the band above the content, unread words grey,
spoken words turn ink and stay ink. `karaoke.py` groups them with the chatflow settings. In 16:9 they are one plain
subtitle line at the bottom, per style.md section 10. The kit hides them during kinetic shots, which carry their own
words, and on the end card.

## Sound map

No sound file ships with this theme. Each project picks its sounds through `media-use` or `real-sfx`, per style.md
section 7, and records their credits in `.media/audio/sfx/CREDITS.md`. The reference's audio is not used.

| Sound | Use | Reference sound it stands in for |
|---|---|---|
| `pop` | Tiles, status chips, attachments, the reply, labels | pop, soft ding |
| `click` | Cable snaps, the send button, checklist ticks | click, tick |
| `laser` | Allowed in `sfx`, not used in the sample | none |
| `swoosh` | Added by `build.py` at every `slide`, `rise`, `morph`, `push`, `whip`, and `wipe` seam | whoosh |

The sample's beats and sounds are the rows in `cues.json` `sfx`. Music: a light, upbeat electronic bed through the
media-use BGM route, at the project standard under the voice.

## Models

None. The kit holds no characters or objects, and the theme has no `vignettes/`. Every card, app, and line is
project markup in `parts/scenes.part`; build a new app screen or diagram there from the tokens above.

## Original assets and what chatflow does not use

Chatflow uses only original or already-recorded assets, listed in `skills/scene-flow/assets/SOURCES.md`: the kit
code, Be Vietnam Pro, and the Lucide icons in `head.part`. The UI is drawn in CSS and SVG.

Not used: the reference's product, brand, logo, wording, screenshots, mono font, music, or sound effects.

## Contracts

Values that code or a check enforces, or that the agent must pass exactly. Everything else is in the sections above.

| Value | Meaning | Enforced by |
|---|---|---|
| 1080 x 1920 | 9:16 frame | `build.py` `FORMATS`; `theme.css` `html, body` and `#root` |
| 1920 x 1080 | 16:9 frame | `build.py` `FORMATS`; `16x9/layout.css`; `chatflow-build-test.py` `Chatflow16x9Test` |
| `in` frames at 30 fps: `fade` 6, `slide` 10, `rise` 10, `morph` 16, `zoom` 7, `push` 12, `pull` 15, `whip` 18, `pan` 22, `wipe` 14, `iris` 8, `cut` 0 | Seam lengths | `build.py` `CHATFLOW_IN`; `chatflow-build-test.py` |
| swoosh on `slide`, `rise`, `morph`, `push`, `whip`, `wipe` | Seams that add a swoosh cue | `build.py` `CHATFLOW_IN`; `chatflow-build-test.py` |
| `kind`: `title`, `diagram`, `app`, `kinetic` | Shot kinds | `build.py` `CHATFLOW_KINDS`; `chatflow-build-test.py` |
| `wipe` opens `kinetic`; `iris` follows `kinetic` into a light shot; `zoom` follows `diagram` or `app` | Seam order | `build.py` `chatflow_shots`; `chatflow-build-test.py` |
| no `band` | Captions have one place per format | `build.py` `invalid band`; `chatflow-build-test.py` |
| `sound`: `pop`, `laser`, `click` | Beat sounds in `sfx` | `build.py` `CLEANUI_SOUNDS` |
| end card start | The later of the last shot start plus 2.50 s and the last spoken syllable plus 0.30 s | `build.py` `resolve_cleanui` |
| end card length 2.67 s | Measured hard cut to the last frame | `build.py` `EC_DUR`; `chatflow-build-test.py` |
| blur cut: 4 frames of blur, then a silent cut | Seam into the end card | `kit/endcard.js` `endCard`; `build.py` |
| 9:16 safe zone: from 288 to 1248 px down and 120 to 888 px across, narrowing to 780 px below 840 px | Every word and key item stays inside it | `npm run check`, `outside_safe_zone` |
| x 160 to 1760, y 80 to 900 | 16:9 content box | style.md section 10; `kit/layout.js` `BOX` |
| `.kc`: left and right 192 px, top 290 px, 160 px high | 9:16 caption band above the content | `theme.css` `.kc` |
| `.kin`: 54px / 700 | 9:16 caption text, above the style.md section 3 floor | `theme.css` `.kin` |
| `maxu` 6, `maxc` 20, sticky | Caption units and characters per line in 9:16 | `karaoke.py` chatflow settings |
| 16:9 subtitle: bottom 56 px, left and right 160 px, 44px / 600 | One plain line, no word lighting | style.md section 10; `karaoke.py` `SUBTITLES`; `16x9/layout.css` `.kc`, `.kin` |
| 160px / 800 | Title `.cf-h1` | style.md section 3; `theme.css` |
| 104px / 800 | Kinetic big word in 9:16 | style.md section 3; `theme.css` `.cf-big-word` |
| at least 40px / 600 | Card, row, bubble, and stat label text | style.md section 3; `theme.css` |
| 24px | Watermark text | `theme.css` `.watermark` |
| `window.CF_FX` rows `[effect, selector, start, ...params]` | Effect names must be keys of `FX`, or `cam` or `cursor`; the selector must match an element | `kit/index.js` `mount` throws |
| `#s-<id>` | One element per shot | `kit/index.js` `mount` throws |
| `tl.set({}, {}, @@end@@);` | Exactly one tail pin, at the end of `timeline.js` | `karaoke.py` |
| colour value | `#RRGGBB`, or the name of a palette role whose value is `#RRGGBB` | `scripts/look.py` |

## Checks

```bash
python3 tests/guide-style-check.py skills/scene-flow/references/themes/chatflow.md
bash tests/theme-fixture.sh /tmp/sf-chatflow --theme chatflow
bash tests/theme-fixture.sh /tmp/sf-chatflow16 --theme chatflow --format 16x9
python3 tests/chatflow-build-test.py
```

The fixture's voice is 35.70 s for the sample script. Its hash is set in `.github/workflows/ci.yml`, in the chatflow
fixture hash step. Run `npm run check` in the built project and snapshot it before any render, with
`npx --yes hyperframes@0.9.84 snapshot --at <times> --no-end -o snapshots/<name>`. Check each seam mid-move, the
cable snap, the send, the check cards, the counter, the kinetic shots, the iris, and the end card, in both formats.
Known warnings in the sample: the watermarks sit outside the safe zone, the clipped rows of the scrolling checklist and
the kinetic big word count as outside the safe zone, the 16:9 packets are too small to break a dead stretch, and the
fast fixture timing holds some caption lines under the reading floor.

## Open items and mismatches

These items differ from the reference or from the measured values. Each has a reason.

- Text is enlarged to the style.md section 3 floors; the reference UI text is smaller.
- Captions follow the cleanui sticky convention, a coordinator decision; the reference has no narration captions.
- 9:16 re-lays the UI for the portrait frame instead of keeping the reference's letterboxed band, a coordinator decision.
- 16:9 uses plain subtitles, per style.md section 10.
- The reference mono font is replaced by Be Vietnam Pro with tabular figures; no new font is bundled.
- Sounds are substitutes; the stated rights do not cover the reference audio. There is no low boom; ticks map to
  `click` and the ding maps to `pop`. The music bed sits at the project standard under the voice, lower than the
  reference.
- The wire draw time within its stagger and the end card edge-light period are estimated, not measured.
- `zoom` has no inner content scale; the inner shot only fades in while the clip grows.
- The sample's dashboard camera is a centred push, not a pan onto a target, so the whole board stays in the frame.
- In 9:16 the app cards reach past the narrowed right edge of the safe zone below the action rail line.
- `glb.js` is copied from the 3D kits but unused, because the theme has no 3D models.
- The sample fixture has no end-card logo.
