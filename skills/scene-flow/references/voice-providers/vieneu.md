# VieNeu-TTS provider copy

Rules for `voice/vieneu.md`, the provider copy that `tts.py` sends with `--provider colab` and
`--provider local`. Both run VieNeu-TTS v3 Turbo.

## Fetch first

Fetch the upstream README before you write the copy, and follow it where it differs from this file:

- https://raw.githubusercontent.com/pnnbao97/VieNeu-TTS/main/README_PYPI.md, the "Key Features" list and the Quick Start.

The README describes the latest release, and Colab and local installs take the latest release too. A machine that installed VieNeu-TTS earlier may run an older version. If the fetch fails, use this file and say so in your report. This file was last checked against that README on 2026-12-02.

## Copy format

- One line per `SCRIPT.md` sentence, in the same order. Lines that start with `#` are notes. Do not write `[pause:…]` lines. `tts.py` takes pauses from `SCRIPT.md`.
- Change only markup. `scriptmd.py` compares the words of each line with `SCRIPT.md`, without case, punctuation, or `[ ]` tags, and stops on any difference. Respell a word in `pronounce.json`, not in the copy.

## Markup

- VieNeu-TTS takes three non-verbal cues inside the text: `[cười]`, `[thở dài]`, and `[hắng giọng]`. Upstream marks them experimental. Use one only where `SCRIPT.md` marks it.
- VieNeu-TTS has no tone control. The style follows the voice, and upstream ignores the `style` argument on v3 Turbo. Drop `[tense]`, `[normal]`, and `[calm]`.
- Avoid `...` and `—`. They make the voice stretch a breath. Use `,` and `.`.

| SCRIPT.md mark | Copy markup |
|---|---|
| `[tense]`, `[normal]`, `[calm]` | none |
| `[laugh]`, `[cười]` | `[cười]` at the same place |
| `[sigh]`, `[thở dài]` | `[thở dài]` at the same place |
| `[clear-throat]`, `[hắng giọng]` | `[hắng giọng]` at the same place |
