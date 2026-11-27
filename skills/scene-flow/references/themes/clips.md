# Clips theme

Clips plays one video clip per scene, full screen, on the voiceover's sentence times. The clips come from outside
the composition: made by a video model, filmed, or screen-recorded. Captions sit on top with a dark halo. The word
being spoken turns the accent colour, the others are white. Select it with `--theme clips` when creating a project.
It supports both formats; see [Composition](#composition) and [Contracts](#contracts).

Use it for videos whose scenes come from a video model. A prompt pack gives the fixed prompt text for one look;
see [Prompt packs](#prompt-packs).

## Create and build a project

```bash
python3 "<skill>/scripts/new-project.py" "<folder>" --name "Tên video" --voice "<recording>" --theme clips
cd "<folder>"
```

The project root gets `cues.json`, `look.json`, and the sample `SCRIPT.md`, about a paper airplane. The theme
ships no assets: put one MP4 per scene in `assets/video/`. The alignment, caption, seam, and sound steps are the
standard ones in `scripts/make.sh`.

For 16:9, add `--format 16x9`. `new-project.py` then copies `themes/clips/16x9/layout.css` into `parts/`, and
`build.py` adds it after the theme CSS. Read [style.md §10](../style.md#10-formats) first.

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
| `x`, `y` | The label's centre in frame pixels, inside the frame. The ranges are in [Contracts](#contracts). |
| `arrow` | Optional. `up`, `down`, `left`, or `right` adds a pointer on that side of the label. |
| `hold` | Optional. Seconds on screen. Default: until the beat's scene ends. |

```json
"callouts": [{"beat": "fix-crease", "text": "Crease", "x": 540, "y": 1100, "arrow": "down", "hold": 1.5}]
```

`build.py` writes each label as a `.co` element holding a `.co-pill`, with a `.co-<arrow>` class for the pointer.
Its look is in [Look](#look), its placement in [Composition](#composition).

| Error | Cause |
|---|---|
| `unknown beat` | `beat` is not in `beats`. The message lists the beat names. |
| `invalid callout` | An entry is not an object, `text` is empty, `x` or `y` is outside the frame, `arrow` is not one of the four, or `hold` is not above 0. |
| `callout outside its scene` | `hold` runs past the end of the beat's scene. Shorten `hold`. |
| `invalid callouts` | `callouts` is not a list, or `parts/` lacks the `@@callouts@@` token. A project made before callouts needs the `#callouts` layer from the template's `scenes.part` and the `CALLOUTS` block from its `timeline.js`. |

## Scene markup

`parts/scenes.part` holds one `div.scene` per scene. Inside it, the wrapper `#w-<id>` holds a muted `<video>` with the
classes `clip shot`, filled from `cues.json`. Clip audio is never played. The end card is `#sc-ec`, with `#ec-logo`,
`#ec-brand`, and `#ec-slogan`. The `#callouts` layer sits above the scenes and `#kara`, the caption layer, above
the callouts.

## Generating clips

1. Write one prompt per scene from a [prompt pack](#prompt-packs). Freeze the fixed blocks and change only the
   scene and action.
2. Make the clip. The author can generate it in any tool and save the MP4 to `assets/video/<scene>.mp4`.
3. If a video generation tool is connected, the agent may use it, but only after the author confirms each call.
   Every call sends the prompt, and any reference image, to an outside service and may cost credits. On the
   Colab media server, start it with `colab-session.py up --server media --models video`, then run
   `python scripts/gen-media.py video "<prompt>" -o assets/video/<scene>.mp4 --width 480 --height 832`.
   Wan 2.1 1.3B makes at most 129 frames, so `--frames 81 --fps 16` gives 5 s.
4. Probe each clip's length with `ffprobe`. Video tools often cannot set the length, so plan scene lengths around
   what came back.
5. Set `sha256` with `sha256sum assets/video/<scene>.mp4`.

`scripts/make-media.py` can trim a clip or hold a frame to make it longer. Narration, music, and sound effects come
from the normal pipeline, so ask the model for no speech or music.

## Prompt packs

A prompt pack is one markdown file per look. It holds the prompt text that stays the same in every scene, so all
the clips of a video share one look. Write each scene's prompt from the pack and change only the scene and the
action. A pack has these sections:

| Section | Holds |
|---|---|
| Page | The canvas colour behind the clips, and the `look.json` values that match it. |
| Style anchor | One paragraph that fixes the look: medium, line, shading, palette, viewpoint, and what the look is not. It is copied word for word into every prompt. |
| Framing | Where the subject sits in the 9:16 frame, clear of the caption band and the platform's buttons. |
| Negatives | What every prompt rules out, such as text and logos, and what the model tends to add to a given subject. |
| Motion prompts | How to write the camera move and the action of a clip. |
| Tested scope | What the pack was tested on, and what is untested. |

The packs:

- [Toon-shaded 3D miniature diorama](../prompt-packs/toon-diorama.md): a first frame from an image model, then a
  clip from an image-to-video model. Light pastel canvas.
- [Stickman A1 classic minimalist](../stickman-styles/a1-classic-minimalist.md) and
  [stickman A7 1930s rubber hose](../stickman-styles/a7-rubber-hose.md): clips from a text prompt. They predate this
  format. A1's `Choose the page` is its Page and its `Character anchor` is the style anchor; its `Rules` hold the
  negatives and the timed action. A7 splits the same content into four numbered blocks.

To add a pack, copy [toon-diorama.md](../prompt-packs/toon-diorama.md) to a new file in
[prompt-packs/](../prompt-packs/), replace each section, and fill Tested scope from a real video.

## Style frames and image-to-video

Make each scene in two steps when the look must hold across the whole video: a first frame from an image model,
then a clip from an image-to-video model that starts on that frame. A clip cannot repair its frame, so approve
every frame before making any clip.

1. Write each frame prompt as the pack's style anchor, then the scene, then the framing line. Keep the anchor
   word for word.
2. Generate each frame from its text prompt alone. Do not pass one approved frame as a reference image for the
   others: in testing, that made every composition alike, and four frames had to be made again from text with
   explicit framing. Fix a frame that drifts with sharper framing text.
3. Check each frame: the look, the object counts, the caption band clear, and no text or marks. Generate frames at
   9:16, the clip's aspect ratio.
4. Crop a corner mark or stray mark instead of generating again. Use one fixed crop for the whole video and scale
   back to the frame size. For example, for a mark in the bottom-right corner of a 768x1376 frame:
   ```bash
   ffmpeg -i frame.png -vf "crop=704:1252:0:0,scale=768:1376" frame-clean.png
   ```
5. Write the motion prompt from the pack, starting with the pack's style line. Without it the clip drifts in
   palette away from its frame.
6. Check each clip against its frame: the same look, no added objects, and motion no faster than asked. Then probe
   its length and set `sha256` as in [Generating clips](#generating-clips).
7. Log every attempt, kept or rejected, in a TSV in the project, such as `research/attempts.tsv`, with the columns
   tag, scene, duration, size, file id, verdict, and reason. The rejects show which prompt lines to change. The
   kept rows give the entries for the project's `SOURCES.md`.

## Look

Footage is the look. Each clip fills the frame edge to edge through `.shot`, which covers the frame and crops the
clip's centre. The composition adds no surface, frame, or card around a clip. All depth, light, and texture come
from the clips, so the look of a video is set in its [prompt pack](#prompt-packs), not in CSS.

`look.json` sets the colours. `build.py` writes each palette role as a CSS variable of the same name.

| Role | Token | Carries |
|---|---|---|
| `palette.canvas` | `--canvas` | The page behind a slide or fade and behind the end card, and the callout pill fill. Match it to the clips' page colour. |
| `palette.ink` | `--ink` | Body text colour, and the fallback for `on-canvas`. |
| `palette.unread` | `--unread` | Required by `look.py`. No clips class uses it. |
| `palette.accent` | `--accent` | The word being spoken, and the callout border and pointer. |
| `palette.on-canvas` | `--on-canvas` | Optional. Text drawn on the canvas: the end-card brand and slogan, and callout labels. Set it to a dark colour on a light canvas, since the default `ink` is white. |
| `background` | `#bg` | The page pattern under the scenes. Plain `canvas` by default. |
| `caption.lit`, `caption.unlit` | `--caption-lit`, `--caption-unlit` | The spoken word and the other caption words. The defaults are `accent` and `ink`. |

Shapes. The only drawn shape is the callout: a rounded pill, `.co-pill`, with a heavy accent border, and an
optional triangular accent pointer, `.co-up`, `.co-down`, `.co-left`, or `.co-right`. The pill stays flat, with no
shadow.

Captions. Words are heavy, white, and centred, with a dark halo from `karaoke.py` instead of a panel, so they read
over any footage. They use `.kc`, `.kin`, `.kw`, and `.kb`. Only the word being spoken is lit; it returns to white
after it is read. In 16:9, `.kin` becomes one plain white subtitle line on a dark rounded box, with no word lighting.

Type. One family, `--font`: Be Vietnam Pro. Captions, callout labels, and the brand are extra bold. The slogan is
lighter. All sizes are in `theme.css` and `16x9/layout.css`.

Density. One clip per scene. On top of it, at most one caption group and a few short callout labels. Nothing else
is drawn over the footage.

## Motion grammar

The composition has no camera. Camera moves and action live inside each clip and come from the pack's motion
prompts. The composition adds only the seams between clips, the caption lighting, and the callouts.

| Move | Character | Use it for | Made by |
|---|---|---|---|
| Blur slide | The outgoing clip leaves to the left and blurs out fast; the incoming clip arrives and clears from a blur into a soft settle. No swoosh. | The next step in the same story, a steady forward beat. | `"in": "slide"`; `seam-stamp` moves `#w-<id>`, the `SLIDES` block in `timeline.js` adds the blur. |
| Dissolve | The outgoing clip fades out and the incoming one fades in. Opacity only, no blur, no movement. No swoosh. | A soft change of time or mood, or two clips that share a framing. | `"in": "fade"`; a `hard` ledger row and the `SLIDES` opacity tweens. |
| Hard cut | Visibility only, no motion, with a swoosh. | A new subject, a turn in the story, or a punch line. The end card always opens this way. | `"in": "cut"`; a `hard` ledger row. |
| Caption lighting | Each word turns accent when it is spoken and back when the next word starts. Groups change on cue. | Every scene. | `karaoke.py` |
| Callout entry | The label rises in on its beat and fades out as its hold ends. | Naming a part at the moment the narrator says it. | `callouts` in `cues.json`; the `CALLOUTS` block in `timeline.js`. |

The timings and eases live in `build.py` (`CLEANUI_IN`) and `timeline.js`. Choose a move by its character, not by
its length. Each hard cut adds a swoosh.

A slide or a dissolve shows the canvas for a moment between the clips, so it works best when the canvas matches
the clips' page colour.

## Composition

The clip is the hero. It takes the whole frame in every scene. Plan the subject inside the clip, not in CSS:
the pack's Framing section places it clear of the caption band and the platform's buttons.

- Hierarchy: the clip first, the caption second, a callout third. A callout names one thing; it never explains.
- Caption band: captions sit in the top band. Set `"band": "mid"` on a scene whose subject fills the top of the frame,
  and write that clip's prompt so the middle of the frame is quiet. Keep important action out of the band used.
- Callouts: centre each label on the thing it names, then move it into open footage so it covers no key action.
  Point the arrow at the thing. Keep labels clear of the caption band, the platform's buttons, and the frame edge,
  and keep them near the middle of the frame. `npm run check` reports `outside_safe_zone` for a 9:16 label outside
  the safe zone in [Contracts](#contracts). Use a hold that covers the narrator's phrase, not the whole scene, when several labels follow each other.
- Labels grow with their text and never wrap, so keep each to one or two words.
- Clip aspect: `.shot` crops to the frame's aspect from the centre. Ask the video model for the frame's aspect, and
  keep the subject near the centre of the clip so a crop never cuts it. A 720x1280 clip scales up to fill 9:16, and
  a 1280x720 or 1920x1080 clip fills 16:9.
- End card: the house mark, brand, and slogan stack centred on the plain canvas in both formats.

In 16:9, a vertical clip loses most of its height. Use landscape clips. Subtitles replace the captions: one plain
line at the bottom, with no `band`. Keep callouts in the 16:9 safe zone from [Contracts](#contracts).

## Sound map

The sample plays `thud` at the start, a `swoosh` on the hard cut into `fix` and into the end card, and a `click`
on the `fix-crease` beat. `cues.json` `sfx` is the source of truth. Music is the project's bed under the voice.

## Determinism

Frames depend only on seek time. HyperFrames seeks each video to the frame for that time, and `sha256` pins the
clip bytes. `build.py` scans `parts/timeline.js` for the same banned APIs as neon3d's vignettes and fails the
build on a match. Generation happens before the build, never during render.

## Contracts

Clips has no kit. These are the values that code or a check enforces, or that the agent must pass exactly.

| Value | Meaning | Enforced by |
|---|---|---|
| `format` `9x16`: 1080 x 1920; `16x9`: 1920 x 1080 | Frame size. 16:9 also needs `parts/layout.css`. | `build.py` `FORMATS`; `theme.css`, `16x9/layout.css`; `clips-build-test.py` `test_page_is_1920x1080_with_plain_subtitles` |
| Callout `x` 0 to 1080, `y` 0 to 1920 in 9:16; `x` 0 to 1920, `y` 0 to 1080 in 16:9 | The label's centre in frame pixels. | `build.py` `resolve_callouts`, `invalid callout`; `test_callout_bounds_follow_the_frame` |
| 9:16 safe zone: from 288 to 1248 px down and 120 to 888 px across, narrowing to 780 px below 840 px where TikTok's action rail widens | Every word and key item stays inside it; outside it goes only texture or decoration. | `npm run check`, `outside_safe_zone`; the hyperframes skill's `references/types/vertical.md`, "The platform's own UI" |
| 16:9 safe zone x 160 to 1760, y 80 to 900 | Subject, text, and callout labels. | [style.md section 10](../style.md#10-formats); no automated check |
| 16:9 subtitle line y 960 to 1024 | One plain line on a dark box, bottom 56 px above the frame edge, at most 56 characters, no `band`. | `16x9/layout.css` `.kc`, `.kin`; `karaoke.py` `SUBTITLES`; `build.py` `invalid band` |
| `band` `top`: caption box y 290, x 192 to 888; `mid`: y 980, x 120 to 780; default `top` | 9:16 caption band per scene. The mid box is narrower because the safe zone ends at x 780 below 840 px. | `build.py` `CLEANUI_BANDS`, written to `.kc` by the `BANDS` block in `timeline.js` |
| Caption group: at most 5 units and 20 characters | One 9:16 caption group, so a full line fits the 696 px top caption box; a unit is a word or a listed compound. | `karaoke.py` `THEME_SETTINGS["clips"]` |
| Body line 44 to 46 px, weight 600; nothing under 40 px | [style.md §3](../style.md#3-text-economy) floors. Captions, callout labels, the slogan, and 16:9 subtitles sit at or above the body floor. | `lint.py` warns on a `font-size` under 40 px in `parts/scenes.part`, `theme.css`, `layout.css`; `npm run check` checks rendered text size |
| `clip.file` under `assets/`; `clip.sha256` the file's SHA-256; `clip.from` 0 or more, default `0` | The pinned clip and its start second. The clip must last `from` plus the scene. | `build.py` `pinned_file`; `clips-build-test.py` |
| `in`: `slide`, `fade`, `cut`; none on the first scene | Seam into a scene. The end card is always `cut`. | `build.py` `CLEANUI_IN`, `resolve_cleanui`; `test_valid_build_writes_seams_and_cues` |
| `sfx.sound`: `pop`, `laser`, `click` | Beat sound. | `build.py` `CLEANUI_SOUNDS` |
| `arrow`: `up`, `down`, `left`, `right`; `hold` above 0, inside the beat's scene | Callout pointer and time on screen. | `build.py` `CALLOUT_ARROWS`, `resolve_callouts` |
| End card at the later of the last scene plus 2.50 s and the last spoken syllable plus 0.30 s | When `#sc-ec` starts. | `build.py` `resolve_cleanui` |
| `palette`: `canvas`, `ink`, `unread`, `accent`, optional `on-canvas` defaulting to `ink`; `background.kind`: `dots`, `grid`, `plain`, `gradient`; `background.pitch` 10 to 200 | `look.json` keys. A colour is `#RRGGBB` or a palette role name. | `look.py` `SPEC["clips"]`, `OPTIONAL`; `test_end_card_text_on_canvas_falls_back_to_ink` |
| No random, `Date`, `performance`, or animation-loop APIs in `parts/timeline.js` | Frames depend on seek time only. | `build.py` `NEON_BANNED` scan; `test_rejects_real_time_api_in_timeline` |

## Checks

```bash
python3 tests/clips-build-test.py
bash tests/theme-fixture.sh /tmp/sf-check-clips --theme clips | tail -1
```

The fixture makes a test-pattern clip per scene. Its hash is in `.github/workflows/ci.yml`. Then take snapshots as
in [verification.md](../verification.md).

## Open items

- Three prompt packs exist. A1 and A7 were tested upstream at 16:9 only. The toon diorama pack was tested on one
  9:16 video with no characters.
- A7 was accepted upstream with a kitchen reference image that is not bundled, so text-only clips may drift.
- Video tools may not output 1080x1920. Lower sizes are scaled up and look softer.
