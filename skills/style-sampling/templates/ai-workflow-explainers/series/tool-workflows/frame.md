# Frame and visual identity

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

`new-episode.py ... --template ai-workflow-explainers/tool-workflows --format 16x9` copies the kit’s `16x9/` over the base kit: `layout.css`,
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


## Contracts

Values that code or a check enforces, or that the agent must pass exactly. Everything else is in the sections above.

| Value | Meaning | Enforced by |
|---|---|---|
| 1080 x 1920 | 9:16 frame | `build.py` `FORMATS`; `theme.css` `html, body` and `#root` |
| 1920 x 1080 | 16:9 frame | `build.py` `FORMATS`; `layout.css`; `ai-workflow-explainers-build-test.py` `test_page_is_1920x1080_with_plain_subtitles` |
| `band` `top`: y 290, left 192 px, right 192 px | Caption box in the top band: y 290 to 450, x 192 to 888, centred on x 540 | `build.py` `CLEANUI_BANDS`; `theme.css` `.kc` |
| `band` `mid`: y 980, left 120 px, right 300 px | Caption box in the mid band: y 980 to 1140, x 120 to 780, inside the narrower safe zone below 840 px; the default for a media scene | `build.py` `CLEANUI_BANDS`; `ai-workflow-explainers-build-test.py` `test_media_video_card` |
| 160 px high | The 9:16 caption box `.kc`; `timeline.js` sets its top, left, and right from the band at each scene start | `theme.css` `.kc`; `timeline.js` `BANDS` |
| `maxu` 6, `maxc` 20 | Caption units and characters per line in 9:16 | `karaoke.py` cue format settings |
| 9:16 safe zone: from 288 to 1248 px down and 120 to 888 px across, narrowing to 780 px below 840 px where TikTok's action rail widens | Every word and key item stays inside it; outside it goes only texture or decoration. | `npm run check`, `outside_safe_zone`; the hyperframes skill's `references/types/vertical.md`, "The platform's own UI" |
| x 160 to 1760, y 80 to 900, centred on x = 960 | 16:9 safe zone | style.md section 10; no automated check |
| y 960 to 1024, bottom 56 px, 44 px text, at most 56 characters | 16:9 subtitle line: one plain line, no word lighting | style.md section 10; `karaoke.py` `SUBTITLES`; `layout.css` `.kc` and `.kin` |
| no `band` in 16:9 | A 16:9 scene with `band` fails with `remove band` | `build.py` `resolve_cues`; `ai-workflow-explainers-build-test.py` `test_rejects_band` |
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
| `tl.set({}, {}, @@end@@);` | Exactly one tail pin, at the end of `timeline.js` | `karaoke.py`; `ai-workflow-explainers-build-test.py` `test_page_has_one_tail_pin_and_caption_container` |
| `@@slides@@`, `@@bands@@` | Each exactly once in `timeline.js` | `build.py` asserts |
| `@@media@@` | Required in `timeline.js` when a scene has `media` | `build.py` `invalid media` |
| `@@media:<id>@@` | Exactly one per media scene in `scenes.part` | `build.py` `missing media slot` |
| `in`: `slide`, `fade`, `cut` | Seam kinds | `build.py` `CLEANUI_IN`; `ai-workflow-explainers-build-test.py` `test_rejects_removed_open_seam` |
| ledger rows | `slide`: no `type`, `swoosh` false. `fade`: `type` `hard`, `technique` `dissolve`, `swoosh` false. `cut` and `ec`: `type` `hard`, `swoosh` true. | `build.py` `cue_seams`; `ai-workflow-explainers-build-test.py` `test_valid_build_writes_seams_and_cues` |
| `band`: `top`, `mid` | Caption bands in 9:16; a media scene needs `mid` | `build.py`; `test_rejects_unknown_caption_band`, `test_rejects_media_on_top_band` |
| `sound`: `pop`, `laser`, `click` | Beat sounds in `sfx` | `build.py` `CLEANUI_SOUNDS`; `test_rejects_unknown_sound` |
| scene id `[a-z][a-z0-9]*` | Unique, not `ec` | `build.py`; `test_rejects_scene_id_ec` |
| beat name `<scene>-<what>` | Its anchor must fall inside its scene | `build.py`; `test_rejects_beat_outside_its_scene` |
| `media.file` under `assets/` | `.png`, `.jpg`, `.jpeg`, `.webp` are stills; any other file is a muted video | `build.py` `pinned_file`, `MEDIA_IMAGES` |
| `media.sha256` | Must match the file | `build.py`; `test_rejects_media_hash_mismatch` |
| `media.from` | Videos only, default 0; the clip must last from `from` to the scene's end | `build.py`; `test_rejects_from_on_media_image`, `test_rejects_media_too_short` |
| end card start | The later of the last scene start plus 2.50 s and the last spoken syllable plus 0.30 s | `build.py` `resolve_cues` |
| colour value | `#RRGGBB`, or the name of a palette role whose value is `#RRGGBB` | `scripts/look.py` |
| `background.kind`: `dots`, `grid`, `gradient`, `plain` | Page pattern | `scripts/look.py` `KINDS`; `test_rejects_unknown_background_kind` |
| `background.pitch`: 10 to 200 px | A whole number of pixels; the default is 60 px | `scripts/look.py` |

