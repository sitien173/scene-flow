# Voice

Settle the author's recording or voice choice before research. Offer a self-recording, third-party TTS, or VieNeu-TTS locally or on Colab. See [voice sources](../../../../../scene-flow/references/voice-sources.md) and the [provider guides](../../../../../scene-flow/references/voice-providers/).

The reference narration is one steady English voice with a narrow loudness range and short pauses between steps. Its accent and age were not checked by listening. Use the author's spoken language and register. Name each step plainly, say each number once, and let the diagram carry the detail. Estimate English speech at 2.6 words per second and Vietnamese speech at 3.62 syllables per second, plus pauses; cut repetition rather than rushing.

Keep `SCRIPT.md` provider-independent, with one spoken sentence per plain line. Run `python scripts/scriptmd.py SCRIPT.md`. Use the parser's delivery, pause and nonverbal marks when needed; put provider-specific markup in a separate provider copy. Add whole-word respellings to `pronounce.json` only for a confirmed TTS mispronunciation or at the author's request. Captions and alignment retain the script text. Prepare the voice and check alignment against the recording before assigning anchors.
