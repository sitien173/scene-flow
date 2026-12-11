# Voice sources

Read from [SKILL.md](../SKILL.md#voice-sources) when a script arrives without audio.

**Provider copy.** `SCRIPT.md` knows no TTS provider. Before `tts.py` runs, write the provider copy beside `SCRIPT.md`: the same sentences in the provider's native markup, one line per sentence. Use the sub-agent `script-writer` where sub-agents exist. Otherwise follow the provider guide yourself. The guide names the official page to fetch first.

| `tts.py --provider` | Copy | Guide |
|---|---|---|
| `elevenlabs`, `vibi` | `voice/elevenlabs.md` | [voice-providers/elevenlabs.md](voice-providers/elevenlabs.md) |
| `colab`, `local` | `voice/vieneu.md` | [voice-providers/vieneu.md](voice-providers/vieneu.md) |

`tts.py` checks the copy word by word against `SCRIPT.md` and stops on a difference. Without a copy, it sends plain sentences with no markup. A self-recording needs no copy.

1. **Self-recording.** Give the author the script line by line and wait for the audio.
2. **Third-party TTS** such as ElevenLabs or OpenAI. The key goes in `~/.config/scene-flow/.env` (see [Setup](../SKILL.md#setup)).
   For Vibi (`api.vibi.pro`, ElevenLabs voices), with `VIBI_API_KEY` in that file, `tts.py` does the whole voice with `python scripts/tts.py --provider vibi [--voice <ElevenLabs voice id>] [--lang vi] [--model eleven_v3]`. Default voice is Quang Toan (`ZsjEJaLQy3sgvwxicmDx`). Vibi charges credits per character of `SCRIPT.md`. The run has no time limit, prints its progress, and can take several minutes. Run it in the background and wait for it to finish, so a command timeout does not kill it after credits are spent.
   For ElevenLabs directly, with `ELEVENLABS_API_KEY` in that file, run `python scripts/tts.py --provider elevenlabs` with the same `--voice`, `--lang`, and `--model` options and the same default voice. `--list` prints the voices in the author's ElevenLabs account. A Voice Library voice must be added to that account first. ElevenLabs also charges credits per character.
3. **VieNeu-TTS on this machine or on Colab.** With local speech set up (see [Setup](../SKILL.md#setup)), run `python scripts/tts.py --provider local [--voice "<name>" | --ref "<clip.wav>"]`; `--list` works too, and no Colab session is needed. Otherwise use Colab. A session spends the author's Colab compute units. The `colab` CLI must be signed in to the author's Google account.
   ```bash
   python "<skill>/scripts/colab-session.py" up       # T4 session; waits for /health
   python scripts/tts.py --list                      # preset voices
   python scripts/tts.py [--voice "<name>" | --ref "<clip.wav>"]
   python "<skill>/scripts/colab-session.py" down     # as soon as voice and ASR are done
   ```
   `up` saves the URL and token to `~/.config/scene-flow/colab.json` (mode 0600), which `tts.py` and `asr.py` read. Never print, copy, or commit the token. `COLAB_URL` and `COLAB_TOKEN` in `~/.config/scene-flow/.env` take precedence, for a server started by hand ([user guide](https://github.com/sitien173/scene-flow/blob/main/USER-GUIDE.md#2-preparing-content)). `tts.py` writes `assets/audio/voiceover.mp3`.

   Agents in other project folders on this machine share the same server. `up` reuses a running server of the same kind. `up` with the other kind, and `down`, stop when another project folder used the server in the last 10 minutes or a job is running; wait and retry. Pass `--force` only after the author confirms no other agent needs the server.

## Normalizing a script from another tool

The author may bring a script written anywhere, such as ChatGPT, in any shape: a scene table, labelled prose, or paragraphs. Normalize it into `SCRIPT.md` before alignment:

- Save the author's text unchanged as `SCRIPT.source.md`.
- Keep only the spoken words: the voiceover column of a table, or the body of prose. Drop beat labels such as `Hook:`, timestamps, list numbers, quotes around a line, markdown, and visual, camera, music, or sound notes; those stay in `SCRIPT.source.md` for the storyboard.
- Put one sentence per line, splitting at `.`, `?`, and `!`. Keep the author's words and their order. Change only numbers, times, percentages, and symbols into the words a speaker says, such as `90%` into "chín mươi phần trăm".
- Carry over what maps onto the marks: tone cues as `[tense]`, `[normal]`, or `[calm]`; a pause without a length as `[pause:0.6s]`; and a laugh, sigh, or throat clear as `[laugh]`, `[sigh]`, or `[clear-throat]`. Leave out marks the source does not suggest.
- Run `python "<skill>/scripts/scriptmd.py" SCRIPT.md`. It prints the sentences, or stops on lines that still hold markdown, timestamps, labels, or list numbers.
- Tell the author what changed, which sentences pass 20 syllables, and that the facts are not checked yet. Do not rewrite the script unless the author asks.
