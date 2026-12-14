# Series process

| Order | Work |
|---|---|
| 1 | Read the series guides, settle voice and open author inputs. |
| 2 | Research, script, and plan sentence cues and scenes. |
| 3 | Present storyboard and wait for author approval. |
| 4 | Prepare voice, align against the recording, and resolve anchors. |
| 5 | Prepare models and media, compose and build. |
| 6 | Check, review, present draft, and wait for author feedback. |
| 7 | Apply feedback, recheck, and render. |

## Storyboard and sentence cues

Plan one visual cue for each sentence, anchored to the spoken word it illustrates. Group sentences into scenes, with cuts between sentences. Give the central claim its own scene and each chapter opener a meaningful picture. Use on-screen text for titles, concise theses, punchlines, and copyable commands, not repeated captions. Name the camera move, picture source, music, and sound cues. Make the payoff the strongest picture and sound; flag private information for blurring. Follow the pacing and safe areas in `skills/scene-flow/references/style.md`. The picture must never claim more than the narration.

Use `skills/hyperframes/references/storyboard.md` and `storyboard-format.md` for the board. Include concept, scene rows with sentence numbers and narration, camera, overlay and sound, audio searches, model and media checklist, and scene grouping for `SCENES`. Use supplied script notes as the starting point. Estimate board times until the recording exists.

In 9:16, the picture changes every 3 to 5 seconds, and no frame holds still for
more than 3 seconds. For 16:9 follow `skills/scene-flow/references/style.md` section 10.

## Models and library

List each required original model with its role, kind, poses and states. Find the nearest parent containing `brand/brand.json`; read `library/toon3d/*/model.json` and reuse only folders with both metadata and preview. Copy a fitting model into `vignettes/<name>/`, never import the library copy. If versions differ, run the series check and fix the project copy. Extend a copy while preserving options, or build a new original model using `skills/3dviz-pro-max/` and `skills/hyperframes/references/types/3d.md` and `types/character.md`. A model folder contains `<name>.js`, `model.json` with name, theme, kind, factory, glb, clips, opts and scene_flow_version, `preview.png`, and optional GLB. The factory takes `(kit, opts)` and returns `group`, `hero`, `update(t, state)`; load GLB asynchronously and use `kit.clipPose`, without Draco, meshopt or KTX2. Build materials with `kit.toon(color)` and call `kit.ink(group)` once; a whole-place model can be a shared-world factory. Build geometry once, make time-based updates deterministic, and take a preview of every required state. After the video passes checks, ask before saving each new or changed model to the channel library; ask before overwriting. Without a channel root keep the model in the project.

## Visual grammar by story format

- Listicle or ranking: show a counter that advances for each item.
- News: show a timeline with the dates that matter.
- Review or comparison: show the options side by side and give the verdict its own scene.
- Story or mini-documentary: show each turning point and follow one main entity.
- Explainer: build one visual metaphor step by step.
