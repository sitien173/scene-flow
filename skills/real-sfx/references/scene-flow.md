# real-sfx in scene-flow

scene-flow ships real-sfx as a plugin skill. Claude Code names it `scene-flow:real-sfx`. Do not copy it to
`~/.claude/skills`: a second copy there would shadow or duplicate the plugin's copy.

## Where things live

| What | Where |
|---|---|
| Scripts, references, the uisfx pack | the skill folder inside the plugin. Read-only: a plugin update replaces it |
| `config.json`, `library_index.json`, `taste.json`, `taste_ratings.json`, `kind_map.json`, `styles/`, embeddings, `listening_log.json`, `ambience_steady.json` | `~/.config/scene-flow/real-sfx/` |
| `venv/`, `models/` (`listen.py install`), `venv-audiolm/` (`hear.py install`) | `~/.config/scene-flow/real-sfx/` |
| Working files of one video | the video project: `work/`, `result/` |

The `REAL_SFX_*` variables still override each path. The selftest uses them.

## First run

```bash
RS="<real-sfx skill folder>/scripts"
python "$RS/setup.py" init --uisfx          # writes ~/.config/scene-flow/real-sfx/config.json; uisfx is already bundled
python "$RS/setup.py" check
```

Add the author's own libraries with `setup.py add-library NAME PATH --index` (README, "Add your sounds").

## Fill a missing kind from Openverse

real-sfx never synthesizes. When the plan leaves a moment quiet because no library sound fits, fetch a real recording
from Openverse by hand, then add it to a shared fallback library.

1. Plan the cues and read which kinds stay quiet:
   `python "$RS/mix.py" work/cues.json --out result/film_sfx.mp4 --plan`.
2. Ask the author before the first download. Name Openverse, as `references/handoff.md` requires.
3. For each missing kind, search Openverse by hand at https://openverse.org. It needs no account. Name the sound
   concretely, such as `glass shatter`. Keep the sound only when its license is CC0 or CC BY. Download it into the
   project's `assets/audio/` as `sfx-<name>.mp3`, and record its source URL, license, and credit line in
   `assets/SOURCES.md`.
4. Copy the file into the shared folder, under a folder named for the kind, so the index can read the kind from the
   path:
   ```bash
   LIB=~/.config/scene-flow/real-sfx/openverse
   mkdir -p "$LIB/glass"
   cp assets/audio/sfx-glass-shatter.mp3 "$LIB/glass/glass-shatter-openverse.mp3"
   ```
5. Copy the sound's line from `assets/SOURCES.md` into `$LIB/CREDITS.md`. A CC BY sound needs that line in
   the post caption of every video that uses it.
6. Register the folder once, then index it:
   ```bash
   python "$RS/setup.py" add-library openverse ~/.config/scene-flow/real-sfx/openverse --tier extra --index
   python "$RS/build_index.py"               # after later additions
   ```
7. Run `from_cues.py` and `mix.py` again.

`--tier extra` keeps the author's own main library first. Openverse anonymous use allows 20 searches a minute and 200
a day.

## With the scene-flow mix

scene-flow places the project's cue sounds with `scripts/add-sfx.py`. No sound file ships with scene-flow: the
storyboard picks each cue file. Use real-sfx for a full sound-design pass on a render, or for moments the cues do not
cover. Do not give one moment a cue sound and a real-sfx sound.

For sounds that must survive a re-render, place them with `scripts/add-sfx.py`, not with the HTML steps in
`references/handoff.md`. Copy the file to `assets/audio/sfx-<name>.mp3`, and record its line in `assets/SOURCES.md`.
Compute its gain with `scripts/sfx-gain.py`. In `add-sfx.py`, add `DURATION["<name>"]` and a row `(t, "<name>", gain)`
to `EXTRA`. Then run `bash scripts/make.sh`. The steps are in scene-flow's `references/audio-mix.md`, section
"Sounds outside the cue set".
