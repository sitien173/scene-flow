# Editing and scene construction

## Compose and check

Anchor every scene change and visual cue to the sentence and spoken word it illustrates. Use the aligned beats, never guessed seconds. Read the storyboard, project preferences, sample parts and kit before composing. Keep subjects and overlays inside the format safe area and clear of captions. Build with `bash scripts/make.sh`; inspect snapshots after scene starts, at beats, near scene ends and through transitions. Seek the same time in different orders and compare frames for determinism. Review against the recording using `skills/hyperframes/references/review.md` and `skills/scene-flow/references/verification.md`.

For horizontal rows of cards use Flexbox, not fixed left coordinates; do not combine fixed widths and unwrappable labels.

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

