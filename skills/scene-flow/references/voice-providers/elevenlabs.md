# ElevenLabs provider copy

Rules for `voice/elevenlabs.md`, the provider copy that `tts.py` sends with `--provider elevenlabs` and
`--provider vibi`. Vibi serves ElevenLabs voices and models, so both use this copy.

## Fetch first

Fetch the official guide before you write the copy, and follow it where it differs from this file:

- https://elevenlabs.io/docs/overview/capabilities/text-to-speech/best-practices.md, sections "Prompting Eleven v4", "Pauses", and "Text normalization".

If the fetch fails, use this file and say so in your report. This file was last checked against that page on 2026-12-02.

## Copy format

- The first line is a note with the model: `# model: eleven_v3`. It must match the `--model` of the `tts.py` run.
- Then one line per `SCRIPT.md` sentence, in the same order. Do not write `[pause:…]` lines. `tts.py` takes pauses from `SCRIPT.md`.
- Change only markup. `scriptmd.py` compares the words of each line with `SCRIPT.md`, without case, punctuation, `[ ]` tags, or `< >` tags, and stops on any difference. Respell a word in `pronounce.json`, not in the copy.

## eleven_v3 and eleven_v4

These models take audio tags: a short instruction in square brackets, placed where the delivery changes.

- Delivery and emotion: `[whispers]`, `[excited]`, `[curious]`, `[sarcastic]`, `[crying]`, `[mischievously]`.
- Human reactions: `[laughs]`, `[sighs]`, `[exhales]`, `[clears throat]`.
- Describe the voice, such as `[low, gravelly voice]`. A tag that reads like a sound cue can come out as a sound effect.
- Ellipses add a pause and weight. Capitals add emphasis, such as `VERY`. Use both sparingly.
- These models do not take SSML. Never write `<break>` or phoneme tags.
- Match the tags to the voice. A calm voice does not shout well.

Map the `SCRIPT.md` marks:

| SCRIPT.md mark | Copy markup |
|---|---|
| `[tense]` | a leading tag such as `[urgent]` or `[excited]`, chosen for the sentence |
| `[normal]` | no tag |
| `[calm]` | a leading tag such as `[calmly]` or `[softly]` |
| `[laugh]`, `[cười]` | `[laughs]` at the same place |
| `[sigh]`, `[thở dài]` | `[sighs]` at the same place |
| `[clear-throat]`, `[hắng giọng]` | `[clears throat]` at the same place |

Add a tag that `SCRIPT.md` does not mark only when the sentence clearly needs it, at most one per sentence.

## Other models

Models other than `eleven_v3` and `eleven_v4` read square-bracket tags aloud. For them, write each sentence without tags. The page above describes `<break time="1.5s" />` for these models, but `SCRIPT.md` pauses already set the gaps between sentences, so do not add breaks.
