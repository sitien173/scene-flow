# Editing and scene construction

## Compose and check

Anchor every scene change and visual cue to the sentence and spoken word it illustrates. Use the aligned beats, never guessed seconds. Read the storyboard, project preferences, the sample parts and the kit before composing. Keep parts inside the content box and clear of captions. Build with `bash scripts/make.sh`; inspect snapshots after scene starts, at beats, and through each seam. Seek the same time in different orders and compare frames for determinism. Review against the recording using `skills/hyperframes/references/review.md` and `skills/scene-flow/references/verification.md`.

## Motion grammar

The reference is one continuous diagram that grows, then changes ground. Inside a scene, parts arrive one at a time on their words, and nothing idles. Between scenes the ground changes, or the camera pushes through the diagram. The grammar, measured on the reference at 30 fps:

- Most scene changes are a dip: the old scene sinks into the next ground in about 7 frames, and the new diagram then builds on the empty ground.
- A crimson wash marks a title, a key term, or a turning point.
- A whip moves from a night reveal to a paper build, or back.
- A zoom or a scatter clears a paper scene for the next paper scene.
- Hard cuts are rare.
- Chips arrive left to right about 3 frames apart; an arc or a bar answers the chip that the narration names.

## Seams

Every scene in `cues.json` uses `"in": "cut"`. The engine then only swaps visibility at the cut, and the kit draws the seam around it. List each seam once in the `SEAMS` table at the top of the EPISODE part of `timeline.js`, as `[from, to, kind, @@start:to@@]`. `seam()` in the KIT part reads the ground of the next scene from its wrap class.

| Kind | What the viewer sees | Reference share and duration | Use it for |
|---|---|---|---|
| `dip` | The old scene sinks into the next ground; its pattern fades in after the cut | 19 of 62 change runs; 7 frames | any change of ground |
| `wash` | The old scene tints crimson, then floods crimson | 5 change runs; 5 to 7 frames | into a crimson title or key term |
| `whip` | The old scene leaves left under a horizontal blur; the next arrives from the right | 6 change runs; 13 to 15 frames | night to paper, paper to crimson |
| `zoom` | The camera pushes into the old scene, which blurs and fades | 3 change runs; 8 to 19 frames | paper to paper, into a detail |
| `scatter` | The old scene's `.piece` parts fly apart, blurred | 2 change runs; 10 to 12 frames | paper to paper, to clear a busy diagram |
| `cut` | Nothing | 1 change run | a hard reveal |

The engine kinds `slide` and `fade` still work; they are not part of this look.

## In-scene patterns

The KIT part of `timeline.js` defines these helpers. Each takes a selector or a list of selectors and a beat time.

| Helper | What it does | Reference |
|---|---|---|
| `chips(sels, t, step)` | Chips or pictograms arrive one by one, each clearing from a small blur | the sentence chip rows |
| `heat(sel, t)` | A chip turns crimson and bumps | the token being explained |
| `arcs(svg, n, to, from, t, hot)` | Draws arcs from cells in `from` to cell `to` over an `.eq` row of `n` cells | attention arcs |
| `bars(sels, t, step)` | Bars grow from their base | attention weights under the chips |
| `counter(sel, t, to, d, suffix)` | A hero number counts up | the token counter |
| `badge(sel, t)` | The step badge spins in | the numbered steps |
| `write(sel, t, d)` | An italic label is written left to right | the italic serif terms |
| `sticker(sel, t, rot)` | Art or a photo drops in with a tilt | illustrations and photos |
| `settle(sel, t)` | A dark card settles from large and grey | the model and MLP cards |
| `deal(sels, t, step)` | Cards are dealt into place one by one | the recap cards |
| `dim(sels, t)` | A part dims to a quarter | switched-off parts |

The shared helpers `pop`, `show`, `bump` and `draw` from `parts/script.js` are also in use. `draw` needs a path with `pathLength="1"` and a dash of 1.

## `cues.json` structure

| Key | Meaning |
|---|---|
| `scenes` | Ordered scene list. The first scene starts at 0 and has no `in` or `at`. Every later scene has `"in": "cut"` and `at`. A scene may set `media`. |
| `beats` | Named anchor words that drive the motion. The name is `<scene>-<what>` and the anchor must sit inside its scene. |
| `sfx` | Sound per beat: `pop`, `laser`, or `click`. |

## Scene markup

Each scene in `scenes.part` is a `div.scene.clip` with id `sc-<id>` and a wrapper `#w-<id>`. Give the wrapper its ground class, then the optional `.pat` layer, then `.stage` with the content, then the two veils `.veil` and `.veil.mul` as its last children. The seams need both veils. Mark the parts that a scatter seam moves with `.piece`.

## On-screen text

Show what the narration does not say in full: the term being defined, the step number, the number, the example sentence. Never put the spoken sentence on screen; the captions carry it. Keep chips to one word each.

## Contracts

| Value | Meaning | Enforced by |
|---|---|---|
| `"in": "cut"` on every scene after the first | The kit draws the seams | `paper-explainers-build-test.py` |
| dip 0.23 s, wash 0.20 s, whip 0.20 s out and 0.27 s in, zoom 0.33 s, scatter 0.33 s | Seam timing, from the measured frame counts | `timeline.js` `seam()` |
| 0.10 s chip step, 0.22 s chip entry | Chip cascade | `timeline.js` `chips()` |
| `.veil` and `.veil.mul` in every wrap that a seam leaves | The dip and wash layers | `timeline.js` `seam()` |
| ledger rows | Every seam is `type` `hard` with `swoosh` true | `build.py` `cue_seams`; `paper-explainers-build-test.py` |
| scene id `[a-z][a-z0-9]*` | Unique, not `ec` | `build.py` |
| beat name `<scene>-<what>` | Its anchor must fall inside its scene | `build.py` |
| end card start | The later of the last scene start plus 2.50 s and the last spoken syllable plus 0.30 s | `build.py` `resolve_cues` |
