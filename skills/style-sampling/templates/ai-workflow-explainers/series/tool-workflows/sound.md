# Sound

Choose a bed and effects that support the approved storyboard, and record their licenses. Mix and verify against the recording using the shared engine.

## Sound map

Sounds come from the files the storyboard picked, in `assets/audio/`.

| Sound | Use | Level |
|---|---|---|
| `thud` | start of the video, added by `add-sfx.py` | house default |
| `swoosh` | hard cut seams only: hook to ch1, draft to ch2, check to pick, ask to ec | house default, see the rule below |
| `pop` | pop beats, such as the hook marks, chapter mascots, check chip, and pick number | `G_POP` |
| `laser` | send button press, pick | `G_LASER` |
| `click` | reserved for numbers, not used in the sample | `G_CLICK` |

The sample's beats and sounds are the rows in `cues.json` `sfx`. The file is the source of truth.

Music: the project's `bed.mp3` under the voice. In the sample build the bed sits 12 dB
under the voice. The reference tempo is estimated at 87 BPM, with low confidence. The genre is not verified.

### Theme rule: swoosh only on hard cuts

This rule is specific to this template. It overrides the house rule in `style.md` section 7, which puts a swoosh
on every cut. `style.md` is unchanged.

- Each ledger seam row carries `swoosh`. `add-sfx.py` adds a swoosh only when the flag is true. Its default
  is true, so other themes are unchanged.
- This template sets `swoosh` true for `cut` seams only. Slide and fade seams are false.
- Slides and fades do not play a swoosh, so the blur or the dissolve carries the transition without extra sound.

