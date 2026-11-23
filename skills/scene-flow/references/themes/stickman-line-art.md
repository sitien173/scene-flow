# Stickman Minimal Line Art theme

Stickman Minimal Line Art is a flat 2D pen-drawing look for short narrated videos. It follows the "B1 Minimal Line Art" style of
the upstream skill `directing-stickman-videos` (MIT, `kaomei/stickman-video-director`, commit
`7e6dd4241a73abc1e97341136c36cbff73c22458`). A near-white warm paper carries a faint square grid. Slender black
pen stick figures act out the spoken line. Hand-drawn props, a few colour accents, and one large handwritten
label carry the meaning. Captions sit in the top band, one word at a time. Spoken words turn ink and stay ink,
unread words are grey.

Select it with `--theme stickman-line-art` when creating a project. There are no 3D assets and no WebGL.

The theme copies the look only: the palette, the grid, the pen style, the proportions, and the Caveat font. It
does not read the upstream skill, and no upstream code, script, or artwork is copied. The theme builds and renders
without the upstream skill.

## Create and build a project

```bash
python3 "<skill>/scripts/new-project.py" "<folder>" --name "Tên video" --voice "<recording>" --theme stickman-line-art
cd "<folder>"
```

The project root gets `cues.json`, `look.json`, and the sample `SCRIPT.md`. The fonts come from `assets/fonts/`,
which every project gets. The figures, props, and labels are inline markup in `parts/`, so no theme asset folder
is copied. The alignment, caption, seam, and sound steps are the standard ones in `scripts/make.sh`.

## `cues.json` structure

`cues.json` has three keys, as in cleanui. Times are never typed in by hand. Each one is an anchor, a sentence
number and a word, resolved against `syl-times.json` by `build.py`.

| Key | Meaning |
|---|---|
| `scenes` | Ordered scene list. The first scene starts at 0 and has no `in` or `at`. Every later scene needs `in` and `at`. A scene may set `band`. |
| `beats` | Named anchor words that drive the motion. The name is `<scene>-<what>` and the anchor must sit inside its scene. |
| `sfx` | Sound per beat. Each row names a beat and one of `pop`, `laser`, `click`. |

Scene `in` kinds, with the seam ledger row that `build.py` writes:

| `in` | Seam into the scene | Ledger type | Swoosh | Motion |
|---|---|---|---|---|
| `slide` | Blur slide. The outgoing scene blurs out in 0.20 s, the incoming scene clears from 8 px blur in 0.47 s. | none (x-axis cut row) | no | blur only |
| `fade` | Dissolve. The outgoing scene fades out in 0.23 s, the incoming scene fades in over 0.27 s. | `hard` | no | opacity only |
| `cut` | Hard cut. Visibility only, no motion. | `hard` | yes | none |

The end card `ec` always starts with a hard cut, so it gets a swoosh. Its time is the later of the last scene
plus 2.50 s and the last spoken syllable plus 0.30 s.

Scene `band` (optional, default `top`): `top` puts the caption top edge at y 300, and `mid` puts it at y 980.

Rules that `build.py` enforces with an error are the cleanui rules: unique lowercase scene ids that are not `ec`,
strictly increasing scene starts, `in` in `slide`, `fade`, or `cut`, `band` in `top` or `mid`, beats inside their
scene, and sounds that name an existing beat and one of the three sound names.

## Sample scene plan

The sample script has eight scenes. The caption word is the anchor that starts the scene or a beat.

| Scene | `in` | Anchor | Picture | Handwritten label |
|---|---|---|---|---|
| `hook` | (first) | "việc", "bỏ" | A figure with a pile of three blocks and a question mark | none |
| `split` | `slide` | "chia" | The figure points at the blocks, and the parts pop | "Chia" |
| `first` | `cut` | "Phần" | The figure holds a card, and writes the first item | "1" |
| `rest` | `fade` | "Chỉ", "mười", "xong" | A clock, and a tick on "xong" | "10 phút" |
| `second` | `cut` | "Phần", "nghỉ" | The figure takes a rest pose beside the second part | "2" |
| `done` | `slide` | "nhỏ", "xong", "bạn" | The stack shrinks, a check mark appears, the figure grins | "xong" |
| `three` | `fade` | "ba", "liền" | The figure cheers beside the three-day label | "3 ngày" |
| `ask` | `cut` | "Bạn", "chưa" | The figure raises a hand to a question mark | none |

No scene repeats the spoken line as a headline. The caption carries the spoken line, and the handwritten label
is a short picture label.

## Look: colours and background

`look.json` in the project root sets every colour and the page background. Change the look there, not in
`theme.css`, a scene, or `timeline.js`. `scripts/look.py` checks each value on every build. A colour is
`#RRGGBB`, or the name of another palette role.

| `look.json` key | Value in the sample | Drives |
|---|---|---|
| `palette.paper` | `#FDFDFC` | `--paper`, the page behind the grid |
| `palette.surface` | `#FFFFFF` | `--surface`, the fill of white props |
| `palette.ink` | `#1B1D22` | `--ink`, the pen lines, the handwritten labels, and the captions |
| `palette.unread` | `#A7ABB3` | `--unread`. The page reads it through `caption.unlit`. |
| `palette.yellow` | `#F7C948` | `--yellow`, the warm prop fill |
| `palette.red` | `#E4572E` | `--red`, the red prop fill and red marker arrows |
| `palette.green` | `#4CAF6A` | `--green`, the green prop fill and the check mark |
| `palette.navy` | `#23406E` | `--navy`, the navy accent dot under a question mark |
| `palette.line` | `#F7F7F7` | `--line`, the grid colour |
| `background.kind` | `grid` | `grid`: 1 px lines. `dots`, `gradient`, and `plain` also work. |
| `background.color` | `line` (`#F7F7F7`) | The grid line colour |
| `background.to` | `paper` | Ignored by `grid` |
| `background.pitch` | `54` | The grid pitch in px, from 10 to 200 |
| `caption.lit` | `ink` | The spoken word. A read word keeps this colour. |
| `caption.unlit` | `unread` | Words not yet read |

Source of the grid values: the upstream B1 reference draws the grid as `rgba(76,90,105,.036)` lines, 0.8 px wide,
on the `#FDFDFC` paper, with a 64 px pitch at 1280 by 720. This theme scales that pitch by 1080 / 1280 to 54 px
for the portrait frame. The line colour `#F7F7F7` is that alpha blended onto the paper, so the page needs no
alpha value. The other colours are original picks in the B1 range.

## Figures, props, and labels

- Figures are slender pen stick figures, about 4.4 heads tall. The head is a round outline, about 120 px across.
  The torso and limbs are single lines. Hands and feet are small ovals. Eyes are black ovals. Brows and mouths
  change per expression.
- Every figure line is `--ink`. The head line is 6 px, and the limbs and props are 5 px, with round caps.
- Props are hand-drawn-style shapes in the look colours, with an ink outline. They are slightly irregular paths,
  not perfect rectangles.
- Marker accents are curved arrows, a tick, and a question mark. They are drawn on with a dash.
- The handwritten label uses Caveat at weight 700. It is the focal text of its scene. The sample uses six labels.
- Each hand touches its prop, and each foot stays on the ground line. Check both on every new pose.

The figure markup lives in `parts/scenes.part`, and `parts/timeline.js` holds the motion. To change a pose,
edit the markup or the tween offsets, then rebuild. The scene artwork is original, drawn for this theme.

## Motion

`timeline.js` follows the cleanui contract. It reads beat times through `@@t:<beat>@@`, calls the shared helpers
in `parts/script.js` (`pop`, `show`, `bump`, `draw`, `gone`, `lift`), and ends with the tail pin
`tl.set({}, {}, @@end@@);`. `karaoke.py` requires exactly one tail pin.

- A head turns about the neck (`svgOrigin` 0 62). A whole arm turns about the shoulder, and a forearm about the
  elbow. Each rotated group rests at 0, so a tween sets an offset.
- Props pop, scale, and draw on. A stack shrinks by scaling the stack prop only, not the page.
- The seams are the same as cleanui: `slide` blurs, `fade` dissolves, and `cut` only changes visibility.
- Motion depends only on the timeline time. The theme has no `Math.random`, no `Date.now`, and no network call
  while rendering. The test checks this on the built page.
- Micro-animation is local to a head, a hand, or a prop. No whole-image zoom is used.

## Captions

- Top band: top edge at y 300. Mid band: top edge at y 980, set per scene with `band`. The caption box is 160 px
  high in both bands, and the text is 54 px at weight 700 in Be Vietnam Pro.
- `maxu` 6 units and `maxc` 40 characters per line, from the stickman-line-art settings in `scripts/karaoke.py`.
- Unread words use `caption.unlit`. The read word takes `caption.lit` at its start and keeps it. Read words never
  fade back.
- No text halo.

## Handwritten text and Caveat coverage

Handwritten labels use Caveat (`assets/fonts/Caveat-latin-vietnamese.woff2`, SIL OFL 1.1). The subset keeps the
weight axis from 400 to 700. Caveat does not cover every Vietnamese letter. A label that uses one of these letters
falls back to a different font, and the label looks wrong. These 80 precomposed letters are missing from Caveat:

```text
ƠơƯưẠạẢảẤấẦầẨẩẪẫẬậẮắẰằẲẳẴẵẶặẺẻẾếỀềỂểỄễỆệỈỉỎỏỐốỒồỔổỖỗỘộỚớỜờỞởỠỡỢợỦủỨứỪừỬửỮữỰựỴỵỶỷ
```

Rules for handwritten labels:

- Use digits, ASCII letters, and the covered Vietnamese letters only, such as "Chia", "10 phút", "3 ngày", and "xong".
- Put longer Vietnamese sentences in the caption, which uses Be Vietnam Pro and covers every letter.
- `tests/stickman-line-art-build-test.py` checks the sample labels against the list above.

## Sound map

Sounds come from the house set in `assets/audio/` only. No Freesound clips are used.

| Sound | Use | Level |
|---|---|---|
| `thud` | start of the video, added by `add-sfx.py` | house default |
| `swoosh` | hard cut seams only: split to first, rest to second, three to ask, and ask to ec | house default |
| `pop` | pop beats, such as the hook pile, the parts, and the done check | `G_POP` |
| `click` | the first card, the tick, and the three days | `G_CLICK` |

Music: the house bed sits under the voice, mixed as described in `references/audio-mix.md`.

### Theme rule: swoosh only on hard cuts

This rule is shared with cleanui. It overrides the house rule in `style.md` section 7, which puts a swoosh on
every cut. `style.md` is unchanged.

- Each ledger seam row carries `swoosh`. `add-sfx.py` adds a swoosh only when the flag is true. Its default is true.
- stickman-line-art sets `swoosh` true for `cut` seams only. Slide and fade seams are false.

## Checks

```bash
bash tests/theme-fixture.sh /tmp/sf-stickman-line-art --theme stickman-line-art
python3 tests/stickman-line-art-build-test.py
```

The fixture's voice is 34.50 s for the 84-word sample script. The current hash is
`c0eb9e7778e15f3164ee23b74dc1563af98752a654b6e29cf0a8b1133e144231`. It is set in `.github/workflows/ci.yml` (the
stickman-line-art fixture hash step) and in `CONTRIBUTING.md`. Snapshot the sample project before any render, with
`npx --yes hyperframes@0.9.84 snapshot --at <times> --no-end -o snapshots/<name>`. Check the hook, the split
slide, a hard cut, a dissolve, the done scene, and the ask scene.

## Open items

Facts from the build are above. These items are open:

- Visual fit to the upstream B1 reference was judged from five snapshots of the sample. It was not compared
  pixel by pixel with the upstream reference frames.
- The props are flat fills with a slightly irregular outline. They are not textured hand-drawn marks.
- The handwritten labels are limited to the covered letters. Caveat lacks the 80 letters above, so a longer
  handwritten Vietnamese phrase needs a different font, which the theme does not ship.
- The sample has no `band` set to `mid`. The mid band is supported by the build and the test does not cover it
  for this theme.
- Safe areas follow the cleanui values: top 240 px and bottom 440 px. Platform guidance has not been checked.
