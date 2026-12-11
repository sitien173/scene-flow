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

For sounds that must survive a re-render, place them with scene-flow's `scripts/add-sfx.py`, not with the HTML steps in
`references/handoff.md`. Run the commands from the project root. There are two cases.

**A real-sfx edit.** The export carries each processed clip with its gain baked in.
1. Export the clips. Take the `mix.py` command that made the approved mix and add `--export-clips work/clips` to it.
   Keep all its other options, for example `--lead-ms`, `--snap-beats`, `--sfx-trim-db`, `--duck`, `--voice-safe`, and
   `--target-lufs`. A rerun with default options gives other start times and gains. The command writes
   `work/clips/sfx_NNN_<role>.wav` and `work/clips/sfx_clips.json`. Each row of the JSON has `file`, `start`, and
   `duration` in seconds. The clips keep the processing of each clip: the pitch, the fades, the pan, and the gain
   with `--sfx-trim-db`, and `start` carries `--lead-ms` and the beat snap. The clips do not keep the bus or master
   processing: the ducking under the voice or the music, the loudness target, and the final limiter. Check the
   result by ear after `make.sh`.
2. Encode each WAV to the MP3 path that `add-sfx.py` reads, `assets/audio/sfx-<name>.mp3`, with the same encoder settings:
   ```bash
   for f in work/clips/sfx_*.wav; do
     n=$(basename "$f" .wav)
     ffmpeg -hide_banner -loglevel error -y -i "$f" -c:a libmp3lame -q:a 2 "assets/audio/sfx-real-${n#sfx_}.mp3"
   done
   ```
   The sound name is then `real-NNN_<role>`.
3. For each row of `sfx_clips.json`, add one row to `EXTRA` in `scripts/add-sfx.py` at unity gain, with the row's
   `start` as the time: `(<start>, "real-NNN_<role>", 1.0)`. Also add
   `DURATION["real-NNN_<role>"] = <duration>`, so the clip keeps the exported length and not the MP3 length.
   Do not run `sfx-gain.py` on these files: the gain is already in them.
4. Record each source in `assets/SOURCES.md`. Run `bash scripts/make.sh`. `add-sfx.py` stops when the summed peak
   reaches 1.0. If it does, lower the gain of the rows that overlap, below `1.0`.

**A raw cue.** Copy the file to `assets/audio/sfx-<name>.mp3` and record its line in `assets/SOURCES.md`. Compute its gain
with `python scripts/sfx-gain.py assets/audio/sfx-<name>.mp3 --cue <thud|swoosh|pop|pop-soft|click|bed>` or with
`--target <dB>`. `sfx-gain.py` requires exactly one of the two. Add `DURATION["<name>"]` and a row `(t, "<name>", gain)`
to `EXTRA`, then run `bash scripts/make.sh`. The steps are also in scene-flow's `references/audio-mix.md`, section
"Sounds outside the cue set".
