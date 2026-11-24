# Clips theme

Clips plays one video clip per scene, full screen, on the voiceover's sentence times. The clips come from outside
the composition: made by a video model, filmed, or screen-recorded. Captions sit on top with a dark halo. Spoken
words turn the accent colour, unread words are white. Select it with `--theme clips` when creating a project.
The theme is 9:16 only.

Use it for stickman videos made with a video model. The prompt packs in [stickman-styles/](../stickman-styles/)
give fixed prompt text for two upstream styles: [A1 classic minimalist](../stickman-styles/a1-classic-minimalist.md)
and [A7 1930s rubber hose](../stickman-styles/a7-rubber-hose.md).

## Create and build a project

```bash
python3 "<skill>/scripts/new-project.py" "<folder>" --name "Tên video" --voice "<recording>" --theme clips
cd "<folder>"
```

The project root gets `cues.json`, `look.json`, and the sample `SCRIPT.md`, about a paper airplane. The theme
ships no assets: put one MP4 per scene in `assets/video/`. The alignment, caption, seam, and sound steps are the
standard ones in `scripts/make.sh`.

## `cues.json` and clips

Clips reads `cues.json` with the same code and rules as cleanui: scenes with `in` kinds `slide`, `fade`, and
`cut`, an optional `band` of `top` or `mid`, beats named `<scene>-<what>`, and `sfx` rows naming a beat and one
of `pop`, `laser`, `click`. Read the `cues.json` structure section of [cleanui.md](cleanui.md) for the full table.

Each scene also needs a `clip`:

| Key | Meaning |
|---|---|
| `file` | Path under `assets/`, such as `assets/video/fold.mp4`. |
| `sha256` | The file's SHA-256. Pins the exact clip, so a swapped file fails the build. |
| `from` | Optional. Second inside the clip where the scene starts. Default `0`. |

```json
{"id": "toss", "in": "slide", "at": {"sentence": 3, "word": "Người"},
 "clip": {"file": "assets/video/toss.mp4", "sha256": "<hash>", "from": 1.5}}
```

The clip plays from `from` for the scene's whole length. `build.py` raises these errors:

| Error | Cause |
|---|---|
| `invalid clip` | No `clip`, `file` not under `assets/`, or `from` below 0. |
| `missing clip` | The file does not exist. |
| `clip hash mismatch` | `sha256` is missing or wrong. The message prints the file's actual hash. Check the clip is the right one, then paste the hash in. |
| `clip too short` | The clip ends before the scene does. Use a longer clip, an earlier `from`, or a shorter scene. |
### Callouts

An optional top-level `callouts` list puts a short label over the clip on a beat, such as the name of a part
when the narrator says it. Keep text out of the clips themselves; models draw it badly. Labels go here instead.

| Key | Meaning |
|---|---|
| `beat` | A name from `beats`. The label appears at that beat's time. |
| `text` | The label, one line. |
| `x`, `y` | The label's centre in frame pixels: `x` from 0 to 1080, `y` from 0 to 1920. |
| `arrow` | Optional. `up`, `down`, `left`, or `right` adds a pointer on that side of the label. |
| `hold` | Optional. Seconds on screen. Default: until the beat's scene ends. |

```json
"callouts": [{"beat": "fix-crease", "text": "Crease", "x": 540, "y": 1100, "arrow": "down", "hold": 1.5}]
```

The label is a pill with a `canvas` fill, an `accent` border and pointer, and `on-canvas` text, 46 px bold. It
rises in on its beat and fades out as its hold ends. It sits below the captions. Keep it clear of the caption band
and the platform's buttons: `npm run check` reports `outside_safe_zone` for a label too near the frame edge. In
testing, a label at `y` 1300 got that warning and one at `y` 1100 did not.

| Error | Cause |
|---|---|
| `unknown beat` | `beat` is not in `beats`. The message lists the beat names. |
| `invalid callout` | An entry is not an object, `text` is empty, `x` or `y` is outside the frame, `arrow` is not one of the four, or `hold` is not above 0. |
| `callout outside its scene` | `hold` runs past the end of the beat's scene. Shorten `hold`. |
| `invalid callouts` | `callouts` is not a list, or `parts/` lacks the `@@callouts@@` token. A project made before callouts needs the `#callouts` layer from the template's `scenes.part` and the `CALLOUTS` block from its `timeline.js`. |


## Scene markup

`parts/scenes.part` holds one `div.scene` per scene with a muted `<video>` filled from `cues.json`. The video is
scaled with `object-fit: cover`, so a 720x1280 clip fills 1080x1920 and a 16:9 clip is cropped at the sides.
Clip audio is never played. The end card is `#sc-ec`.

## Generating clips

1. Write one prompt per scene from a prompt pack. Freeze the fixed blocks and change only the scene and action.
2. Make the clip. The author can generate it in any tool and save the MP4 to `assets/video/<scene>.mp4`.
3. If a video generation tool is connected, the agent may use it, but only after the author confirms each call.
   Every call sends the prompt, and any reference image, to an outside service and may cost credits.
4. Probe each clip's length with `ffprobe`. Video tools often cannot set the length, so plan scene lengths around
   what came back.
5. Set `sha256` with `sha256sum assets/video/<scene>.mp4`.

`scripts/make-media.py` can trim a clip or hold a frame to make it longer. Narration, music, and sound effects come
from the normal pipeline, so ask the model for no speech or music.

## Look

`look.json` sets `palette.canvas`, `ink`, `unread`, `accent`, the `background`, and `caption.lit` and
`caption.unlit`. The canvas shows behind a slide or fade and behind the end card. Match it to the clips' page
colour.

## Captions

Captions are 50 px, white with a dark halo, so they read over any footage. They sit in the top band unless a scene
sets `band: "mid"`. Keep important action out of the caption band when writing prompts.

## Sound map

The sample plays `thud` at the start, a `swoosh` on the hard cut into `fix` and into the end card, and a `click`
on the `fix-crease` beat. `cues.json` `sfx` is the source of truth. Music is the house bed under the voice.

## Determinism

Frames depend only on seek time. HyperFrames seeks each video to the frame for that time, and `sha256` pins the
clip bytes. `build.py` scans `parts/timeline.js` for the same banned APIs as neon3d's vignettes and fails the
build on a match. Generation happens before the build, never during render.

## Checks

```bash
python3 tests/clips-build-test.py
bash tests/theme-fixture.sh /tmp/sf-check-clips --theme clips | tail -1
```

The fixture makes a test-pattern clip per scene. Its hash is in `.github/workflows/ci.yml`. Then take snapshots as
in [verification.md](../verification.md).

## Open items

- Only A1 and A7 have prompt packs. Both were tested upstream at 16:9 only.
- A7 was accepted upstream with a kitchen reference image that is not bundled, so text-only clips may drift.
- Video tools may not output 1080x1920. Lower sizes are scaled up and look softer.
`palette.on-canvas` is optional and defaults to `ink`. It colours text drawn on the canvas: the end-card brand and
slogan, and callout labels. The default `ink` is white, so set `on-canvas` to a dark colour on a light canvas.

