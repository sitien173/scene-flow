# Episode workflow

1. Read the chosen template's `CHANNEL.md`, series `TEMPLATE.md`, `REMIX.md`, and
   `kit/README.md`; read `voice.md`, `frame.md`, `editing.md`, `footage.md`, and
   `sound.md` as their steps require. The series step table supplies the details.
2. Settle the voice first. Ask together for only the missing topic, duration, format,
   and recording or voice source. Follow `../../scene-flow/references/voice-sources.md`.
3. Research facts and sources, then write `SCRIPT.md`, one spoken sentence per line.
   Follow the [script rules](../../scene-flow/SKILL.md#script-normalization) and
   [script parser](../../scene-flow/scripts/scriptmd.py), including delivery and pause
   marks, and the [alignment guide](../../scene-flow/references/alignment.md).
4. **Author stop 1:** plan the storyboard using
   `../../hyperframes/references/storyboard.md` and `storyboard-format.md`.
   Show the script and shot plan with estimated timing and wait for approval.
5. Scaffold, then prepare the approved voice and align it. From the skills directory:

   ```bash
   python style-sampling/scripts/new-episode.py <folder> --template <slug>/<series> --format <9x16|16x9> --name <name>
   cd <folder>
   python scripts/prep-voice.py <recording>
   python scripts/asr.py small
   python scripts/plan-beats.py
   python scripts/align-asr.py
   ```

   Alternatively pass `--voice <recording>` to the scaffolder and skip the separate
   preparation. Set `SCENES` in `scripts/plan-beats.py` to cover every script sentence.
   Check alignment against the recording before placing cues.
6. Prepare models and licensed media, then compose and build the series kit:

   ```bash
   bash scripts/make.sh
   npm run check
   npx hyperframes snapshot --at <times> --no-end -o snapshots/review
   npx hyperframes preview --background
   ```

   For `vignettes` projects add `--timeout 170000` to the snapshot command.
   See [traps](../../scene-flow/references/traps.md) for troubleshooting.
   Review with `../../hyperframes/references/review.md` and
   `../../scene-flow/references/verification.md`. Inspect snapshots and actual audio,
   fix failures, and keep render frames deterministic.
7. **Author stop 2:** share the draft preview and relevant stills, identify any
   stand-ins, and wait for feedback. Apply approved corrections and recheck.
8. Render in the project directory. Use the name in `meta.json` when no output name
   was requested:

   ```bash
   npx --yes hyperframes@0.10.45 render --browser-gpu --player-ready-timeout 180000 -o renders/<name>.mp4
   ```

   The second line
   of the render summary must say `hardware gpu`; report `software gpu` as CPU
   capture. If render reports Chrome missing while snapshot works, see the cache
   entry in [traps](../../scene-flow/references/traps.md). Report the output path,
   duration, checks, limitations, and media licenses. Do not publish or claim an
   unrun check passed.

9. **Offer the showcase once.** After the author has reviewed a render, ask once
   whether to share the project to the community showcase. Share only when the
   author agrees; see [showcase](../../scene-flow/references/showcase.md).

## Guides

Use [topics](topics.md), [facts](facts.md), [script](script.md), [post captions](post-captions.md), and [new template](new-template.md) as needed.
