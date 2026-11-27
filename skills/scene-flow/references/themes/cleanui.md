# Cleanui theme

Cleanui is a flat 2D explainer look for short narrated videos about working with AI tools. A pale grey page with a
faint dot grid carries white icon tiles with soft shadows, product marks, a chat card, a checklist, a screenshot slot,
media cards for the author's footage, and one original teal mascot at each chapter opener. Text on screen is short:
a chapter title, product names, and the picture's own labels. The spoken line stays in the captions only.
Captions sit in the top band, or in the mid band on the scenes that set it. They show one word at a time:
spoken words turn ink and stay ink, unread words are grey.
Select it with `--theme cleanui` when creating a project. There are no 3D assets and no WebGL.

This theme has no vignettes. Its scene list, beats, and sounds live in `cues.json`, and its sample
`SCRIPT.md` is about splitting work between AI tools.

## Create and build a project

```bash
python3 "<skill>/scripts/new-project.py" "<folder>" --name "Tên video" --voice "<recording>" --theme cleanui
cd "<folder>"
```

The project root gets `cues.json` and the sample `SCRIPT.md`. The theme has no asset files:
`stage.part` draws the mascot and the starburst inline. The alignment, caption, seam, and sound steps are the
standard ones in `scripts/make.sh`.

## `cues.json` structure

`cues.json` has three keys. Times are never typed in by hand. Each one is an anchor, a sentence number and
a word, resolved against `syl-times.json` by `build.py`.

| Key | Meaning |
|---|---|
| `scenes` | Ordered scene list. The first scene starts at 0 and has no `in` or `at`. Every later scene needs `in` and `at`. A scene may set `band` and `media`. |
| `beats` | Named anchor words that drive the motion. The name is `<scene>-<what>` and the anchor must sit inside its scene. |
| `sfx` | Sound per beat. Each row names a beat and one of `pop`, `laser`, `click`. |

Scene `in` kinds. Motion grammar below says when to use each one.

| `in` | Seam into the scene | Ledger type | Swoosh |
|---|---|---|---|
| `slide` | Blur slide left. The outgoing scene blurs out fast, the incoming scene clears from blur and settles. | none (x-axis cut row) | no |
| `fade` | Dissolve. Opacity only, no blur. | `hard` | no |
| `cut` | Hard cut. Visibility only, no motion. | `hard` | yes |

The end card `ec` always starts with a hard cut, so it gets a swoosh. `build.py` sets its time; see Contracts.

Scene `band` (optional, default `top`). The band positions are in Contracts.

| `band` | Use |
|---|---|
| `top` | default, just under the platform top bar |
| `mid` | scenes whose top area holds a large mark or a tile, such as the done scene, and every media scene |

Rules that `build.py` enforces with an error:

- Scene ids are lowercase letters or digits, unique, and not `ec`.
- Scene start times are strictly increasing.
- `in` must be `slide`, `fade`, or `cut`. The former `open` kind is removed, and a build with `open` fails with `invalid in`.
- `band` must be `top` or `mid`. Any other value fails with `band must be one of`.
- A beat name must start with an existing scene id, and its time must fall inside that scene.
- A sound must name an existing beat and one of the three sound names.

## Media cards: talking heads, live action, and AI footage

A scene may show one media card: the author's talking head, live-action b-roll, AI-generated clip, screen
recording, or still. The look comes from reference video 01 of `@ayaichonguoidilam` (2026-11-21), at 8 to 14 s
and 46 to 48 s. The card is a 16:9 rounded frame with the tile shadow, class `.media`, which holds its size and
place above the mid band. On its scene's start it slides in from the right, tilted, a little enlarged, and blurred,
then settles. The `MEDIA` list in `timeline.js` plays this entry. The seam blurs the card out with its scene. The
entry was read by eye from 15 fps frames, not measured per pixel. The caption reads under the card in the mid band,
as in the reference.

```json
{"id": "talk", "in": "slide", "at": {"sentence": 3, "word": "Tên"},
 "media": {"file": "assets/video/talk.mp4", "sha256": "<hash>", "from": 1.5}}
```

| Key | Meaning |
|---|---|
| `file` | Path under `assets/`. `.png`, `.jpg`, `.jpeg` and `.webp` are stills; any other file is a muted video. |
| `sha256` | The file's SHA-256. A swapped file fails the build, and the message prints the actual hash. |
| `from` | Videos only. Second inside the clip where the scene starts. Default `0`. |

A media scene defaults to `band` `mid`; `top` fails with `needs band mid`. Its markup in `scenes.part` is an
untimed scene, because a video must not sit inside a timed element. `build.py` fills the slot with a timed
`<video class="clip media">` or an `<img class="media">`:

```html
<div class="scene" id="sc-talk">
  <div class="wrap" id="w-talk">@@media:talk@@</div>
</div>
```

Use landscape footage. The card is cover-fit, so a vertical clip loses its top and bottom; a vertical clip that
must play whole belongs in the clips theme. The video plays muted; the voiceover stays the only voice track.

`build.py` errors: `invalid media`, `missing media`, `media hash mismatch`, `media too short`, and
`missing media slot` when `scenes.part` lacks exactly one `@@media:<id>@@` for the scene.

## Scene markup and tokens

Each scene in `scenes.part` is a `div.scene.clip` with id `sc-<id>` and a wrapper `#w-<id>`. Its
`data-start` and `data-duration` use `@@start:<id>@@` and `@@dur:<id>@@`, which `build.py` fills in.

`timeline.js` reads beat times through `@@t:<beat>@@`. It calls the shared helpers in `parts/script.js`
(`pop`, `show`, `bump`, `tl`). Three tokens come from `build.py`:

- `@@slides@@` holds the blur and fade seams. `timeline.js` adds the blur or opacity tweens for each one.
- `@@bands@@` holds the caption band per scene, and `timeline.js` sets the `.kc` top, left, and right at each scene start.
- `@@media@@` holds the media cards and their start times, and `timeline.js` plays each card's entry.

`timeline.js` must end with the tail pin `tl.set({}, {}, @@end@@);`, because `karaoke.py` requires exactly one.

The screenshot slot `.shot` is an empty styled frame. It holds no image and no text. The author places a
screenshot there in a later step, so a slot never carries a third-party image.

Text classes:

- Chapter title: `.h1.chap` with `.bot`. It is one line and it is a short label, not the spoken sentence. A
  title below the action rail line must fit the narrower safe zone there; see Contracts.
- In-scene headline: `.h1` with a semibold `.top` line and a bold `.bot` line. The sample uses none, because the
  caption already carries every spoken line.
- Number and step counter: `.num`, in the accent colour.
- Number callout: `.callnum`, `on-accent` text on a starburst.
- Label pill: `.label`, `on-ink` text on the ink pill.
- Product name under a mark: `.name`.

## On-screen text and the sample scene plan

The rules come from style.md sections 3 and 4. Each scene shows only what the caption does not:

- The hook has a radial ray overlay behind the two product marks. The marks pop in on their words, and the names sit under them.
- Each chapter opener has a number, a short title that the chapter's word reveals (`ch1-title` on "viết",
  `ch2-title` on "kiểm"), a large icon tile that shows the meaning (sparkles for a draft, a search glass for a
  check), a starburst, and the teal mascot.
- The draft card body is a structure outline, "Mở bài · Thân bài · Kết luận". It is not the spoken line.
  Below the card, an empty screenshot slot `.shot.low` waits for the author's image.
- The checklist is three chips under the ChatGPT tile. They are a picture of the list, not a copy of the sentence.
- The pick scene shows the two product marks, a starburst with the number "2", a dashed leader, and the label
  "Claude". The label is a product name, not the spoken verb.
- The done scene shows a file tile, a download glyph, and a two-line terminal mock: the command and the saved
  file name. Its caption uses the mid band.
- The ask scene shows the two product marks, the send button, and a chrome sphere, with no question text.

No scene shows a word from its spoken line as a headline or label. Product names and the picture's own labels
are the only text.

## Look

Cleanui is calm and flat. A light page, a few large white objects that float on soft shadows, one warm accent, and
heavy rounded type. `theme.css` holds every size, radius, and shadow. Use its classes and tokens; do not restate
their values in a scene.

- Page: `--paper` under the `#bg` pattern. The pattern is quiet, a faint dot grid by default, so the objects carry
  the frame.
- Surfaces: `--surface` fills the icon tile `.tile`, the large tile `.tile.big`, the ChatGPT mark tile
  `.logo-openai`, the chat card `.chat`, the chip `.chip`, the screenshot slot `.shot`, and the media card
  `.media`. All are rounded squircles or pills.
- Shapes: squircles for tiles, cards, and panels; pills for `.chip` and `.label`; circles for the send buttons
  `.send` and `.send-big` and for the chrome sphere `.sphere`. Line art is the Lucide icon set through `.ico`,
  with round caps and joins in `--ink`.
- Depth: flat 2D. Depth comes only from the soft, diffuse drop shadow under each surface and from the gradient
  of `.sphere`. There is no perspective and no lighting.
- Ink: `--ink` carries text, the label pill `.label`, the chip tick box, the leader lines, and the OpenAI mark.
- Accent: `--accent` is used sparingly, for the chapter number `.num`, the send buttons, the starburst `.burst`,
  and the radial rays `.radial`. `--on-accent` is the text and icons on it.
- Terminal: `.term` is a dark panel in `--term` with `--term-text` and dimmed `--term-dim` text. It is an
  original CSS mock, not a screenshot.
- Mascot: `.mascot` uses the `#art-mascot` symbol, a teal squircle in `--mascot` with a `--face` smile. The
  starburst `.burst` uses `#art-burst`, six accent rays.
- Density: few objects per scene, each one large, with open page around them. One idea per scene.
- Type: Be Vietnam Pro, weights 600, 700 and 800, subset woff2 in `assets/fonts/`, under SIL OFL 1.1. It reads
  bold and friendly. Titles and numbers are heavy; names, chips, and terminal text are semibold. The type floors
  are in Contracts.
- Captions: `.kc` holds the line, `.kin` the text, `.kw` and `.kb` each word. Unread words use
  `caption.unlit`. A word that is being read takes `caption.lit` at its start and keeps it, because the theme is
  `sticky`. Read words never fade back. There is no text halo: the lit and unlit shadows are both `LIT`, a
  transparent value. Per-word timing comes from `syl-times.json`.

### Colors and background

`look.json` in the project root sets every colour and the page background. Change the look there. Do not change
`theme.css`, a scene, or `timeline.js` to change a colour. The template's `look.json` holds the defaults.

At build time `build.py` writes the palette as CSS variables (`--paper`, `--ink`, and so on) and writes the page
pattern from `background`. `karaoke.py` reads the `caption` colours. `scripts/look.py` checks every value on each
build.

| `look.json` key | Drives |
|---|---|
| `palette.paper` | `--paper`, the page behind the pattern |
| `palette.surface` | `--surface`, icon tiles, the chat card, chips, the screenshot slot, and the OpenAI tile |
| `palette.ink` | `--ink`, text, the label pill, the chip tick box, the leader lines, and the OpenAI mark |
| `palette.on-ink` | `--on-ink`, text on the label pill. Defaults to `surface`. |
| `palette.on-accent` | `--on-accent`, the number callout and the send button icons. Defaults to `surface`. |
| `palette.unread` | `--unread`. The page reads it through `caption.unlit`. |
| `palette.accent` | `--accent`, the chapter number, the send buttons, the starburst, and the radial rays |
| `palette.mascot` | The teal mascot body |
| `palette.face` | The mascot's eyes and smile |
| `palette.term` | `--term`, the terminal panel |
| `palette.term-text` | `--term-text`, the terminal text |
| `palette.term-dim` | `--term-dim`, dimmed terminal text |
| `palette.line` | `--line`, the screenshot slot border |
| `background.kind` | `dots`: radial dots. `grid`: thin lines. `gradient`: a top-to-bottom gradient from `color` to `to`. `plain`: no pattern. |
| `background.color` | The dot or line colour, or the top of a gradient |
| `background.to` | The bottom of a gradient. Defaults to `paper`. The other kinds ignore it. |
| `background.pitch` | The pattern pitch. Dots sit half a pitch in from the edge. |
| `caption.lit` | The spoken word. A read word keeps this colour. Defaults to `ink`. |
| `caption.unlit` | Words not yet read. Defaults to `unread`. |

Sources of the defaults: the page, ink, accent, and unread values come from the SPEC and the reference frames.
The default dot pitch is a SPEC value. The mascot, face, and terminal values are original designs.

Fixed colours that the look does not change: `--claude` in `theme.css` is Claude's brand tile, and its white
glyph and the Claude header in the chat card keep white. The product marks, the chrome sphere, the drop shadows,
and the white mask stroke of the pick leader are fixed too.

Rules for new scenes and CSS:

- Use `var(--<role>)` only, never raw hex. For a tint, use `color-mix(in srgb, var(--accent) 22%, transparent)`,
  as the radial rays do.
- A dark look changes only `look.json`. The dark example below was rendered and checked. It sets `paper` to
  `#141617`, `surface` to `#1E2124`, `ink` to `#EDEDED`, `on-ink` to `paper`, `unread` to `#8A8F96`, `line` to
  `#33383E`, `term` to `#0B0C0D`, and `background` to `kind` `grid` with `color` `#2F3439`.

## Motion grammar

All motion is 2D: slides, blur, dissolves, pops, presses, and draws. There are no camera moves. Every move starts on
a beat, an anchor word in `cues.json`, so the picture lands on the word that names it. The kit helpers and
`timeline.js` hold every duration and ease; pick the move by its character, not by its numbers.

Seams between scenes:

| Seam | Character | Use it for | Produced by |
|---|---|---|---|
| Blur slide | The leaving scene blurs out fast; the next scene moves in from the right, clears from blur, and settles softly. | The next step inside the same thought or chapter. | `in: slide`: a seam-stamp `cut` row on the x axis plus the blur tweens from `@@slides@@` |
| Dissolve | A quiet crossfade, opacity only, no blur. | A change of focus inside one topic, such as moving from a tool to its checklist. | `in: fade`: a `hard` ledger row plus the opacity tweens from `@@slides@@` |
| Hard cut | Instant, with a swoosh. | A chapter opener, a new idea, and the end card. | `in: cut`: a `hard` ledger row, visibility only |

Seams are stamped into `index.html` by `motion-doctrine`'s `seam-stamp.mjs` from `ledger.json`. Slide rows
carry no `type` key and use the x axis. Fade and cut rows are `hard`, which seam-stamp turns into visibility
only. The blur and the opacity tweens come from `@@slides@@` in `timeline.js`. `build.py` sets the seam timing
in `CLEANUI_IN`.

Entries and emphasis inside a scene:

| Move | Character | Use it for | Produced by |
|---|---|---|---|
| Pop | Grows from small with a light overshoot. | A mark, tile, starburst, mascot, chip, or sphere that appears on its word. | `pop()` |
| Show | Fades in while it rises a short way. | Titles and product names. | `show()` |
| Press | Dips, then springs back. | A send button pressed on its word. | `bump()` with a factor below 1 |
| Pick | The chosen item grows a little; the other fades to half strength. | A choice between two items. | `bump()` with a factor above 1, and a `tl.to` on `autoAlpha` |
| Leader draw | A dashed line draws from its start dot to the callout. | Joining a label to a number or a mark. | `#pick-leader` and its mask path `#pick-draw` in `timeline.js` |
| Ray bloom | Accent rays open behind the marks, then fade away. | The hook, once. | `#hook-radial` in `timeline.js` |
| Terminal slide | The panel slides in a short way from the left out of a blur and stays inside the safe zone. | A command and its result. | `#done-term` in `timeline.js` |
| Ring turn | The dashed ring of the download glyph turns. | A save or download. | `#done-glyph circle` in `timeline.js` |
| Media entry | The card slides in from the right, tilted, enlarged, and blurred, then settles. | Every media card. | `@@media@@` and the `MEDIA` loop in `timeline.js` |

Keep emphasis rare. One pop per beat, and let the caption carry the words.

## Composition

Lay out each scene from its content. The sample's inline positions fit the sample's content only; do not copy them.

- Hierarchy: one subject gets the largest area. That is the main mark, tile, card, panel, or media card. Names,
  chips, bursts, and the mascot are smaller and sit around it.
- Centering: center every visual on the frame's vertical axis, which is also the top-band caption axis. Leave no
  extra right margin. The mid-band caption sits left of that axis, clear of TikTok's action rail; see Contracts.
- Fill the content band: the main content fills the space between the caption bottom and the footer row, centred
  in that space. Scale cards and tiles up until the widest one nearly reaches the edge of the 9:16 safe zone in
  Contracts. Keep every word and key item inside the safe zone; only texture or decoration goes outside it.
- Mid band: when a scene sets `band` `mid`, the content goes above the caption, because the safe zone leaves no
  room for a panel below it. The done scene stacks its terminal panel and file tile above the caption.
- Footer row: a row such as a step dock goes below the main content, near the bottom of the safe zone and still
  inside it.
- Rows: never hard-code left offsets for a row of two to four nodes, slots, or cards. Wrap the row in `.crow`,
  which spaces its children evenly across the content width. Add `.low` when the row's labels reach below the
  action rail line, so the row keeps to the narrower safe zone there. Put each icon and its label in a `.cslot`,
  with the label in `.clabel`, so labels wrap and text at the floor never collides across columns.
- Components scale to content: `.chip` grows with its text between its minimum and maximum width. `.label` sizes
  to its text. `.h1` spans the content width and centres its lines. `.callnum` centres in its own box over a
  `.burst`. Give each `.burst` its own size and rotation with an inline style, so no two bursts look alike.
- Chapter opener: a `.num`, a `.tile.big` with a glyph that shows the meaning, a `.h1.chap` title, a `.burst`,
  and the `.mascot`.
- Full-frame screenshot or photo: a scene or moment built on a real screenshot or photo fills the whole frame, with
  no card border, radius, or shadow. The caption sits on the frosted pill `.capbg`. Pan and zoom the image so each
  focus point sits below the pill and inside the safe zone. Fade the pill in and out with the image when the scene
  has other parts. If the scene carries a scale transform, size the image box to the inverse of that transform so
  it still covers the frame.

## 16:9 layout

`new-project.py ... --theme cleanui --format 16x9` copies `themes/cleanui/16x9/` over the theme: `layout.css`,
which `build.py` adds after the theme CSS, and 16:9 versions of `scenes.part` and `cues.json`. Read
[style.md §10](../style.md#10-formats) first. In 16:9, these rules replace the caption and composition rules
above. The safe zone, the subtitle line, and the leader viewBox are in Contracts.

- Keep the main content in the safe zone, centred on the frame's vertical axis.
- Subtitles are one plain line of white text on a dark box at the bottom. There is no word lighting. Scenes take
  no `band`; `build.py` rejects one.
- `layout.css` moves titles `.h1` and `.num` to the left edge of the safe zone, and sizes the chat, shot, and
  terminal cards so two fit side by side. Tiles, logos, chips, and type keep their 9:16 sizes.
- The media card is larger and centred above the subtitles. The frosted pill `.capbg` is hidden. A real
  screenshot or photo fills the whole frame.
- `layout.css` centres the end card.

## Patterns and where the kit uses them

The patterns come from the cleanui reference breakdown (`research/theme-cleanui/SHOTS.md`, section 8).
Each row names the kit part that implements it.

| Pattern | Kit part | Used in the sample |
|---|---|---|
| P01 hard cut | `cut` seam, `hard` ledger row | hook to ch1, draft to ch2, check to pick, ask to ec |
| P02 blur slide | `slide` seam, `SLIDES` blur tweens | ch1 to draft, pick to done, done to ask |
| P03 dissolve | `fade` seam, `SLIDES` opacity tweens | ch2 to check. The ledger technique name is `dissolve`; the tween changes opacity only, with no blur. |
| P04 pop | `pop()` helper | marks, bursts, mascots, chips, file tile, sphere |
| P05 radial overlay | `#hook-radial` | hook |
| P06 leader line draw | `#pick-leader`, `#pick-draw` | pick |
| P07 number callout | `.callnum` on a starburst | pick, "2" |
| P08 starburst variants | `.burst` with inline size and rotation | ch1, ch2, pick |
| P09 black label pill | `.label` | pick, "Claude" |
| P10 caption word highlight | `karaoke.py` with `.kin`, `.kw`, `.kb` | every scene |
| P11 terminal slide with blur | `#done-term` | done |
| P12 chrome sphere | `.sphere` | ask |
| P14 dashed download glyph | `.glyph`, `#done-glyph` | done |

Not in the kit: P13 composited hands, dropped by the SPEC, and P15 the dog mascot, which is a third-party
character and is not cloned.

## Sound map

Sounds come from the files the storyboard picked, in `assets/audio/`.

| Sound | Use | Level |
|---|---|---|
| `thud` | start of the video, added by `add-sfx.py` | house default |
| `swoosh` | hard cut seams only: hook to ch1, draft to ch2, check to pick, ask to ec | house default, see the rule below |
| `pop` | pop beats, such as the hook marks, chapter mascots, check chip, and pick number | `G_POP` |
| `laser` | send button press, pick | `G_LASER` |
| `click` | reserved for numbers, not used in the sample | `G_CLICK` |

The sample's beats and sounds are the rows in `cues.json` `sfx`. The file is the source of truth.

Music: the project's `bed.mp3` under the voice. In the sample build the bed sits 12 dB
under the voice. The reference tempo is estimated at 87 BPM, with low confidence. The genre is not
verified, see the open items below.

### Theme rule: swoosh only on hard cuts

This rule is specific to cleanui. It overrides the house rule in `style.md` section 7, which puts a swoosh
on every cut. `style.md` is unchanged.

- Each ledger seam row carries `swoosh`. `add-sfx.py` adds a swoosh only when the flag is true. Its default
  is true, so other themes are unchanged.
- cleanui sets `swoosh` true for `cut` seams only. Slide and fade seams are false.
- Slides and fades do not play a swoosh, so the blur or the dissolve carries the transition without extra sound.

## Original assets and what cleanui does not use

Cleanui uses only redistributable or original assets. Every file is listed in
`skills/scene-flow/assets/SOURCES.md`.

- Mascot: an original teal squircle with two dot eyes and a smile. `stage.part` draws it inline, so `mascot` and
  `face` colour it.
- Starburst: an original six-ray accent. `stage.part` draws it inline, so `accent` colours it.
- Product marks: the project's `assets/logos/` (Claude and OpenAI), from the official source, through the
  `mk-claude` and `mk-openai` symbols in `head.part`, used under style.md section 6.

Not used: any character, mascot, or hoodie from the reference video, any third-party app or site
screenshot, any stock photo, any footage or person from the reference videos, and the reference's music or
sound effects. Media cards hold only files the author supplies and may publish. Terminal and chat panels are
drawn in CSS. Screenshot slots stay empty until the author supplies an image.

## Contracts

Values that code or a check enforces, or that the agent must pass exactly. Everything else is in the sections above.

| Value | Meaning | Enforced by |
|---|---|---|
| 1080 x 1920 | 9:16 frame | `build.py` `FORMATS`; `theme.css` `html, body` and `#root` |
| 1920 x 1080 | 16:9 frame | `build.py` `FORMATS`; `layout.css`; `cleanui-build-test.py` `test_page_is_1920x1080_with_plain_subtitles` |
| `band` `top`: y 290, left 192 px, right 192 px | Caption box in the top band: y 290 to 450, x 192 to 888, centred on x 540 | `build.py` `CLEANUI_BANDS`; `theme.css` `.kc` |
| `band` `mid`: y 980, left 120 px, right 300 px | Caption box in the mid band: y 980 to 1140, x 120 to 780, inside the narrower safe zone below 840 px; the default for a media scene | `build.py` `CLEANUI_BANDS`; `cleanui-build-test.py` `test_media_video_card` |
| 160 px high | The 9:16 caption box `.kc`; `timeline.js` sets its top, left, and right from the band at each scene start | `theme.css` `.kc`; `timeline.js` `BANDS` |
| `maxu` 6, `maxc` 20 | Caption units and characters per line in 9:16 | `karaoke.py` cleanui settings |
| 9:16 safe zone: from 288 to 1248 px down and 120 to 888 px across, narrowing to 780 px below 840 px where TikTok's action rail widens | Every word and key item stays inside it; outside it goes only texture or decoration. | `npm run check`, `outside_safe_zone`; the hyperframes skill's `references/types/vertical.md`, "The platform's own UI" |
| x 160 to 1760, y 80 to 900, centred on x = 960 | 16:9 safe zone | style.md section 10; no automated check |
| y 960 to 1024, bottom 56 px, 44 px text, at most 56 characters | 16:9 subtitle line: one plain line, no word lighting | style.md section 10; `karaoke.py` `SUBTITLES`; `layout.css` `.kc` and `.kin` |
| no `band` in 16:9 | A 16:9 scene with `band` fails with `remove band` | `build.py` `resolve_cleanui`; `cleanui-build-test.py` `test_rejects_band` |
| `viewBox="0 0 1080 1920"`, `viewBox="0 0 1920 1080"` | Leader SVG in 9:16 and in 16:9, so path points are frame pixels | `.leader` size in `theme.css` and `layout.css` |
| 104px / 800 | Chapter title `.h1.chap .bot` floor | style.md section 3; `theme.css` |
| at most 480 px wide below 840 px | A chapter title below the action rail line, centred on x 540: about 8 characters at 104 px | `npm run check`, `outside_safe_zone` |
| `.crow`: left 192 px, right 192 px; `.crow.low`: left 300 px, right 300 px | A centred row across the 9:16 safe zone; `.low` keeps it in x 300 to 780 below 840 px | `theme.css` `.crow` |
| `.chat`, `.shot`, `.term`, `.media`: left 192 px, 696 px wide; `.shot.low`: left 300 px, 480 px wide | 9:16 cards span the safe zone, so keep them above 840 px; `.shot.low` is the screenshot slot for below 840 px | `theme.css` |
| 62px / 800 | Key label floor, in a pill: `.label` | style.md section 3; `theme.css` |
| 44px | Chip text floor: `.chip` | style.md section 3; `theme.css` |
| 44 to 46px / 600 | Body line floor | style.md section 3 |
| 130 to 190px | Icon or glyph floor; the `.tile.big` glyph meets it | style.md section 3; `theme.css` |
| 40px | No text below it | `lint.py` `MIN_FONT` warns; `npm run check` checks rendered text size |
| `pop(sel, t, d, s)` | Pop in from scale `s`, default 0.7, over `d`, default 0.5 s | `parts/script.js` |
| `show(sel, t, d, y)` | Fade in and rise from `y`, default 36, over `d`, default 0.5 s | `parts/script.js` |
| `bump(sel, t, k, base)` | Scale to `base * k`, then back to `base`, default 1 | `parts/script.js` |
| `tl.set({}, {}, @@end@@);` | Exactly one tail pin, at the end of `timeline.js` | `karaoke.py`; `cleanui-build-test.py` `test_page_has_one_tail_pin_and_caption_container` |
| `@@slides@@`, `@@bands@@` | Each exactly once in `timeline.js` | `build.py` asserts |
| `@@media@@` | Required in `timeline.js` when a scene has `media` | `build.py` `invalid media` |
| `@@media:<id>@@` | Exactly one per media scene in `scenes.part` | `build.py` `missing media slot` |
| `in`: `slide`, `fade`, `cut` | Seam kinds | `build.py` `CLEANUI_IN`; `cleanui-build-test.py` `test_rejects_removed_open_seam` |
| ledger rows | `slide`: no `type`, `swoosh` false. `fade`: `type` `hard`, `technique` `dissolve`, `swoosh` false. `cut` and `ec`: `type` `hard`, `swoosh` true. | `build.py` `cleanui_seams`; `cleanui-build-test.py` `test_valid_build_writes_seams_and_cues` |
| `band`: `top`, `mid` | Caption bands in 9:16; a media scene needs `mid` | `build.py`; `test_rejects_unknown_caption_band`, `test_rejects_media_on_top_band` |
| `sound`: `pop`, `laser`, `click` | Beat sounds in `sfx` | `build.py` `CLEANUI_SOUNDS`; `test_rejects_unknown_sound` |
| scene id `[a-z][a-z0-9]*` | Unique, not `ec` | `build.py`; `test_rejects_scene_id_ec` |
| beat name `<scene>-<what>` | Its anchor must fall inside its scene | `build.py`; `test_rejects_beat_outside_its_scene` |
| `media.file` under `assets/` | `.png`, `.jpg`, `.jpeg`, `.webp` are stills; any other file is a muted video | `build.py` `pinned_file`, `MEDIA_IMAGES` |
| `media.sha256` | Must match the file | `build.py`; `test_rejects_media_hash_mismatch` |
| `media.from` | Videos only, default 0; the clip must last from `from` to the scene's end | `build.py`; `test_rejects_from_on_media_image`, `test_rejects_media_too_short` |
| end card start | The later of the last scene start plus 2.50 s and the last spoken syllable plus 0.30 s | `build.py` `resolve_cleanui` |
| colour value | `#RRGGBB`, or the name of a palette role whose value is `#RRGGBB` | `scripts/look.py` |
| `background.kind`: `dots`, `grid`, `gradient`, `plain` | Page pattern | `scripts/look.py` `KINDS`; `test_rejects_unknown_background_kind` |
| `background.pitch`: 10 to 200 px | A whole number of pixels; the default is 60 px | `scripts/look.py` |

## Checks

```bash
python3 tests/guide-style-check.py skills/scene-flow/references/themes/cleanui.md
bash tests/theme-fixture.sh /tmp/sf-cleanui --theme cleanui
python3 tests/cleanui-build-test.py
```

The fixture's voice is 36.50 s for the 89-word sample script. Its hash is set in `.github/workflows/ci.yml`, in
the cleanui fixture hash step; compare the last line of the fixture with that value.
Snapshot the sample project before any render, with `npx --yes hyperframes@0.9.84 snapshot --at <times>
--no-end -o snapshots/<name>`. Check the chapter opener frames, the hard cut frames, the fade frames, the
pick leader frames, and the end card.

## Open items and mismatches

Facts from the build are above. These items are open or differ from the SPEC:

- Number callout colour. The number is white on the accent starburst, so it reads on the burst. The SPEC lists
  the callout as accent, and it also places the starburst beside the number, not behind it. The author should
  confirm which layout the reference uses.
- Hands (P13) are not built, and the dog mascot (P15) is not in the kit.
- Stems. Source separation was not run, so there are no reference music or SFX stems. The project's bed and
  cue sounds stand in.
- Tempo and genre of the reference bed. The 87 BPM value is estimated with low confidence.
- Voice-under-music level in LUFS. The reference level is not measured, so the 12 dB setting is a proposal.
- Fade curve. The dissolve is an opacity tween with the eases in `timeline.js`. It is not a measured curve.
- Dot pitch. The reference pitch was read from one frame and is not confirmed.
- Text review: the sample no longer repeats captions as headlines. The author should confirm this in the
  preview before the first real video.
