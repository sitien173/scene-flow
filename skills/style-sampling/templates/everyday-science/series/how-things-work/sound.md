# Sound

Choose a bed and effects that support the approved storyboard, and record their licenses. Mix and verify against the recording using the shared engine.

## Sound

Toon3d uses the sounds the storyboard picked, in `assets/audio`, mixed by `scripts/add-sfx.py`. `build.py` writes the
cues into `ledger.json`. The gains are the constants in `add-sfx.py`.

| Event | Sound | Gain |
|---|---|---|
| Hard `cut` between vignettes | `swoosh` | 0.70 |
| Seam into the end card | `swoosh` | 0.70 |
| `sfx` row with `pop`, such as a callout appearing | `pop` | 0.40 |
| `sfx` row with `laser` | `laser` | 0.55 |
| `sfx` row with `click` | `click` | 0.60 |
| `move` and `light` transitions | none | |

Pops are rationed per style.md §7; [Contracts](frame.md#contracts) gives the spacing. `build.py` prints each dropped pop,
for example `sfx: pop at 19.10 dropped, 1.60 s after the last pop`. The reference video uses dings and pops on
each label; the cue set has no ding, so the theme maps labels to rationed pops.

