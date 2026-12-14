# Sound

Choose a bed and effects that support the approved storyboard, and record their licenses. Mix and verify against the recording using the shared engine.

## Reference measurements

- Voice: the vocal stem measures -14.3 LUFS integrated; the full mix measures -14.3 LUFS with a loudness range of 1.9 LU and a true peak of 0.4 dBFS.
- Music: a bed plays under the whole narration. The music and effects stem measures -25.7 LUFS, so the bed sits about 11 LU under the voice. It is silent in only 2.6 percent of 10 ms windows.
- Tempo: an autocorrelation estimate gives 166.7 BPM, or 83 BPM at half time. Confidence is low, and the genre was not checked by listening.
- Effects: 78 onset candidates in the music and effects stem; 6 fall within 0.4 s of a major scene change. Effects are sparse and most seams are silent. The list is a signal-level estimate, not a verified cue sheet.

## Sound map

Sounds come from the files the storyboard picked, in `assets/audio/`. No sound file ships with the template.

| Sound | Use | Level |
|---|---|---|
| `thud` | start of the video, added by `add-sfx.py` | house default |
| `swoosh` | every seam, because every seam is an engine cut; leave `sfx-swoosh.mp3` out to keep seams silent, as in the reference | house default |
| `pop` | a diagram part that the narration names: an arc, a callout, a path | `G_POP` |
| `click` | a hero number or a year | `G_CLICK` |

The bed sits about 11 LU under the voice, as measured. Set its gain with `scripts/sfx-gain.py --cue bed`.

## Reference audio

The author holds rights to the reference audio. Its music stem has only one narration-free window, 7.1 s at the end, so the template ships no reference audio. To use the reference bed in a channel, ask the author for the original music file.
