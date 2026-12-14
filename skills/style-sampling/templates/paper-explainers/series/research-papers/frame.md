# Frame and visual identity

## Look

The look is an editorial diagram on paper. A warm cream page with a faint dot grid or circuit traces, black-outlined
white parts with a white halo and a soft shadow, one crimson accent, a condensed serif for words, and a heavy
geometric sans for numbers and names. Three grounds carry the rhythm: paper for building, night for reveals,
crimson for titles and turning points. `theme.css` holds every size, radius, and shadow. Use its classes and
tokens; do not restate their values in a scene.

- Grounds: a scene wrap with no ground class shows the page and its `#bg` dot grid. `.g-night` is the charcoal
  ground and `.g-red` is the crimson ground. Each ground may carry one `.pat` layer: `.traces` for circuit
  traces, `.grain` for the fine dot grain of the crimson ground. `.glow` adds a soft crimson glow behind a night
  reveal.
- Parts: every part has a black outline and the white halo, so it reads like a sticker on any ground. The token
  chip `.chip` holds one word; `.chip.hot` is the crimson chip. `.card` is the dark card with a bold name;
  `.card.lite` is the white card. `.pill` is the crimson callout. `.badge` is the numbered step disc.
  `.sticker` holds drawn art or a photo with a white border and a slight tilt.
- Diagrams: SVG in a fixed viewBox, scaled to the content box. The kit ships a network (`.net`), a chart
  (`.chart`), attention arcs over an equal-column row (`.arcs` over `.eq`), and bars under the same row
  (`.bars`). Lines are ink; the line that matters is crimson and thicker.
- Type: Noto Serif Display, condensed, for chips, labels, pills and subtitles; italic for labels. Montserrat
  ExtraBold for hero numbers, badges and card names. Both are SIL OFL 1.1 and ship in `assets/fonts/` with
  Latin, Latin Extended and Vietnamese subsets. The reference serif is a condensed high-contrast face; Noto Serif
  Display at its narrowest width is the closest bundled match.
- Illustrations: the reference uses engraved, cross-hatched drawings with a white sticker border, in sepia ink
  with crimson accents. `footage.md` says how to make or source them. The kit draws only simple pictograms: a
  person, a paper, a small network.
- Density: one diagram per scene, built part by part. Leave open page around it.

### Colors and background

`look.json` in the project root sets every colour and the page background. The cues look schema has fixed role
names, so this kit gives some roles a new job. Change the look there, not in `theme.css`, a scene, or
`timeline.js`.

| `look.json` key | Drives |
|---|---|
| `palette.paper` | The cream page and the paper ground |
| `palette.surface` | Chip, card, sticker and pictogram fill; text on crimson and on dark cards |
| `palette.ink` | Outlines, text, axes, network lines |
| `palette.on-ink` | Text on ink. Defaults to `surface`. |
| `palette.on-accent` | Text on crimson chips, pills and badges. Defaults to `surface`. |
| `palette.unread` | Unlit caption words, grey arcs, grey bars, the second curve |
| `palette.accent` | Crimson: the crimson ground, hot chips, badges, pills, key lines, labels on paper |
| `palette.mascot` | The bright crimson for labels and arcs on the night ground |
| `palette.face` | Circuit traces on the paper ground |
| `palette.term` | The night ground |
| `palette.term-text` | Circuit traces on the night ground |
| `palette.term-dim` | The dark card fill |
| `palette.line` | Rules and the lines of the paper pictogram |
| `background.kind`, `color`, `pitch` | The dot grid of the paper page |
| `caption.lit`, `caption.unlit` | 9:16 caption words |

Sources of the defaults: paper, ink, accent, the bright crimson, the night ground, the traces and the dot grid are
medians sampled from reference frames; see the research SPEC. The dot colour was sampled at the dot centre.

## Composition

Lay out each scene in the content box `.stage`, a centred flex column. Do not place parts with fixed coordinates.

- Put a step's badge and label in `.head`, which sits at the top left of the content box.
- Put parts side by side in `.line`, and chips in `.row`, which wraps. Use `.eq` instead of `.row` when arcs
  or bars must line up with the chips; it gives each chip an equal column.
- One subject per scene gets most of the box: a hero number, a diagram, or a chip row.
- Keep every word inside the safe zone; only the ground pattern and the glow go outside it.
- In 9:16 the same scenes stack in the narrower box under the caption band; chip rows wrap.

## 16:9 layout

`new-episode.py ... --template paper-explainers/research-papers --format 16x9` copies the kit's `16x9/` over the
base kit. Its `layout.css` widens the content box, raises type and part sizes, and puts the subtitle line at the
bottom. Read [style.md section 10](../../../../../scene-flow/references/style.md#10-formats) first.

- Subtitles are one plain line of white text on a dark box. Scenes take no `band`; `build.py` rejects one.
- The reference is 16:9 and has no subtitles. The subtitle line is the house rule for 16:9.

## Contracts

Values that code or a check enforces, or that the agent must pass exactly. Everything else is in the sections above.

| Value | Meaning | Enforced by |
|---|---|---|
| 1080 x 1920 | 9:16 frame | `build.py` `FORMATS`; `theme.css` `html, body` and `#root` |
| 1920 x 1080 | 16:9 frame | `build.py` `FORMATS`; `16x9/parts/layout.css` |
| `.stage` 9:16: left 120 px, right 300 px, top 470 px, bottom 680 px | Content box under the top caption band, inside the 9:16 safe zone where the action rail narrows it below 840 px | `theme.css`; `npm run check` `outside_safe_zone` |
| `.stage` 16:9: left 160 px, right 160 px, top 80 px, bottom 180 px | Content box inside x 160 to 1760, y 80 to 900 | `layout.css`; style.md section 10 |
| `band` `top`: y 290 | The 9:16 caption box of every scene without media | `build.py` `CUES_BANDS` |
| `band` `mid`: y 980 | The 9:16 caption box of a media scene, under the card | `build.py` `CUES_BANDS`; `needs band mid` |
| `.media` 9:16: x 200 to 760, y 500 to 950; 16:9: x 560 to 1360, y 150 to 710 | Media card box, above the mid band and inside the content box | `theme.css` and `layout.css` `.media` |
| `@@media:<id>@@` | Exactly one slot in `scenes.part` for each scene with `media` | `build.py` `missing media slot` |
| y 960 to 1024, bottom 56 px, 48px text | 16:9 subtitle line | `karaoke.py` `SUBTITLES`; `layout.css` `.kc` and `.kin` |
| 52px 9:16, 72px 16:9 | Chip text; floor 44px | style.md section 3; `theme.css` and `layout.css` `.chip` |
| 200px 9:16, 280px 16:9 / 800 | Hero number | `.hero` |
| 80px 9:16, 120px 16:9 | Italic label | `.label` |
| 120px | Step badge disc | `.badge` |
| 47 px | Dot grid pitch, measured on the reference | `look.json` `background.pitch`; `scripts/look.py` |
| 720 px | Circuit trace tile | `theme.css` `--trace` and `.pat.traces` |
| `viewBox="0 0 900 520"`, `viewBox="0 0 900 560"` | Network and chart coordinates | `scenes.part` |
| 40px | No text below it | `lint.py` `MIN_FONT`; `npm run check` |
| `tl.set({}, {}, @@end@@);` | Exactly one tail pin, at the end of `timeline.js` | `karaoke.py`; `paper-explainers-build-test.py` |
| `@@slides@@`, `@@bands@@`, `@@media@@` | Each exactly once in `timeline.js` | `build.py` asserts |
| colour value | `#RRGGBB`, or the name of a palette role whose value is `#RRGGBB` | `scripts/look.py` |
