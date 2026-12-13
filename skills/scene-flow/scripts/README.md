# The pipeline scripts

`new-project.py` copies these into a project's `scripts/`; run them from the project root. They read
and write project files in the working directory (`SCRIPT.md`, `beats.json`, `asr-words.json`,
`vo-alignment.json`, `syl-times.json`, `parts/`, `index.html`, `ledger.json`).

## Themes and project branding

`new-project.py` requires `--theme neon3d|toon3d|macro3d|papercraft|cleanui|stickman|promptcanvas|launch|chatflow`; there is no default theme. It copies the selected theme into
the project's `parts/`, records the theme in `meta.json`, and copies that theme's assets. An older project without a
`theme` value builds as neon3d. A project that names a removed theme stops with
`theme <name> was removed; only neon3d, toon3d, macro3d, papercraft, cleanui, stickman, promptcanvas, launch and chatflow are supported`. In `build.py`, `BRAND_NAME` defaults to `Soi Repo`
and `BRAND_LOGO` is empty, so the end card shows no logo.
`SLOGAN` starts as `Slogan của bạn`. On every build, the nearest `brand/brand.json` above the project, the channel's brand file,
overrides all three; `build.py` prints the values it used.

## The pipeline

```bash
python "<skill>/scripts/new-project.py" "<folder>" --name "Tên video" --voice "<recording>" --theme <theme>
cd "<folder>"
python scripts/asr.py small              # -> asr-words.json
python scripts/plan-beats.py             # -> beats.json (scaffold for the aligner only)
python scripts/align-asr.py              # -> vo-alignment.json, syl-times.json, cut points in silence
python scripts/make-media.py             # the author's clips retimed + blurred, page stills
# ... author parts/ at the syllable times, set SC & co. in build.py ...
bash scripts/make.sh                     # build.py -> karaoke.py -> seam-stamp -> add-sfx.py -> lint.py
npm run check
```

## What each one is

| script | generic? | edit per project |
|---|---|---|
| `new-project.py` | **yes** | — run from the skill: shared template + selected theme + scripts + assets into a new folder; `--theme neon3d|toon3d|macro3d|papercraft|cleanui|stickman|promptcanvas|launch|chatflow` (required); `--format 9x16|16x9`, default 9x16, 16x9 for every theme |
| `prep-voice.py` | **yes** | `--tempo` only when the author chooses a faster read |
| `tts.py` | **yes** | — Vietnamese voice from SCRIPT.md via VieNeu-TTS on Colab, or on this machine with `--provider local`: default voice Hải Đăng, `--voice <preset>`, `--ref <clip.wav>`, `--list`; or via Vibi with `--provider vibi` (`VIBI_API_KEY` from `.env`, `--voice <ElevenLabs id>`, `--lang`, `--model`); or via the ElevenLabs API with `--provider elevenlabs` (`ELEVENLABS_API_KEY` from `.env`, same options plus `--list`); sends the provider copy `voice/elevenlabs.md` or `voice/vieneu.md` when it exists, checked word by word against SCRIPT.md, else plain sentences; applies `[pause]` lines; levels it with prep-voice.py |
| `asr.py` | mostly | `language="vi"`; model as argv (`small`, `medium`) via OpenAI Whisper on Colab, or whisper.cpp on this machine with `--local` through `hyperframes transcribe` |
| `gpu-check.py` | **yes** | — run from the skill: finds an NVIDIA GPU or Apple Silicon, whisper-cli, and vieneu; prints `recommendation: local` or `colab` and the missing install steps |
| `scriptmd.py` | **yes** | — reads `SCRIPT.md` for `tts.py` and `plan-beats.py`: one sentence per plain line, an optional leading `[tense]`, `[normal]`, or `[calm]` tone mark, `[pause:0.6s]` lines for the silence after a sentence, and `[laugh]`, `[sigh]`, `[clear-throat]` cues inside a sentence, with `[cười]`, `[thở dài]`, `[hắng giọng]` read as the same cues. All marks are intent only. `read_voice()` checks a provider copy word by word against SCRIPT.md. Any other unknown `[mark]` stops the run, as do markdown, timestamps, beat labels, list numbers, or a script that is only a table; `python scripts/scriptmd.py SCRIPT.md` prints the sentences |
| `settings.py` | **yes** | — reads credentials and machine config from `~/.config/scene-flow/.env` (mode 600) for every script; environment variables are never read. `python scripts/settings.py NAME` prints one value for a shell pipe |
| `colab.py` | **yes** | — shared client for the Colab speech and media servers (reads `COLAB_URL` and `COLAB_TOKEN` from `.env`, else the session file `colab-session.py up` writes) |
| `colab-session.py` | **yes** | — run from the skill: `up` starts a T4 Colab session running `colab/server.py` through the `colab` CLI, or `colab/media_server.py` with `--server media [--models image|video|all]`; one server at a time, shared by every project folder on this machine. `status`, `down` stops it and deletes the session file. Switching servers and `down` refuse while another folder used the server in the last 10 minutes or a job runs, unless `--force`; a lock file serializes `up` and `down` |
| `gen-media.py` | **yes** | — `image|video "<prompt>" -o <file>` on the Colab media server; `--width`, `--height`, `--seed`, `--steps`, and for video `--frames`, `--fps`, `--cfg`, `--negative`; prints the file and the seed |
| `stock.py` | **yes** | — free stock photos: `search "<english query>"` queries Pexels, then Pixabay (`PEXELS_API_KEY`, `PIXABAY_API_KEY` from `.env`; a provider without a key is skipped), or one provider with `--provider pexels|pixabay|unsplash` (`UNSPLASH_ACCESS_KEY`); `--orientation` defaults to the `meta.json` format, `--count` 3 to 30; writes `research/stock/<query>/candidates.json` and a numbered `sheet.jpg`, and caches responses for 24 h in `research/stock/cache/`. `get <provider>:<id> [--name <slug>]` downloads the pick to `research/stock/`, calls the Unsplash `download_location`, and adds the licence and credit line to `assets/SOURCES.md` |
| `postiz.py` | **yes** | — optional: uploads a finished render and creates a Postiz post (reads `POSTIZ_URL` and `POSTIZ_API_KEY` from `.env`); run only when the author asks |
| `plan-beats.py` | no | the `SCENES` table — sentence ranges per scene |
| `align-asr.py` | **yes** | — matches the script to `asr-words.json` once: writes `vo-alignment.json` and `syl-times.json`, moves syllable starts out of silence, and prints the silent stretch at every sentence gap; `-q` skips the per-syllable listing. To test other times for silence, run `npx hyperframes audio assets/audio/voiceover.mp3 --only silence` |
| `make-media.py` | engine yes | the `CLIPS` and `CROPS` lists (segments, crops, blur boxes) |
| `cdp.mjs` | **yes** | — `shot <url> <out.png> [--w --h --dpr --wait --js --clip --pad]`, `eval <url> <out.txt> --expr`, `page <url> <out.webp> --targets "name=selector,..." [--json --max-h --wait]` |
| `look.py` | **yes** | — loads and checks `look.json` for `build.py` and `karaoke.py`; colors are `#RRGGBB` or another role name |
| `build.py` | mostly | `SC` (cuts), `STEPS`, `BRAND_NAME`, `BRAND_LOGO`, `SLOGAN`, `PARTS` |
| `karaoke.py` | mostly | `SIDES`, `DARK`, `SKIP`; add `COMPOUNDS` for new two-syllable words |
| `add-sfx.py` | mostly | `RISER`, `LASER`, `CLICK`, `POP`, `EXTRA`, `BED`. Duration, voice end and swooshes are read from the files. Every laser, ledger cues included, is led by 0.05 s. Warns on pops closer than 3 s or within 0.5 s of a swoosh, except the end-card pop |
| `lint.py` | **yes** | — run last by `make.sh`; fails on a `bounce` or `elastic` ease, a duplicate id, or a `<use>` with no target id; warns on raw hex colors in `parts/scenes.part` and `parts/timeline.js` and on a `font-size` under 40px in `parts/scenes.part`. `npm run check` covers safe zones, overlap, overflow, and rendered text size |
| `sfx-gain.py` | **yes** | — gain for a new sound file from its measured mean: `--cue thud|swoosh|pop|pop-soft|click|bed` or `--target <dB>`; `--seconds <n>` measures only the first n seconds |
| `make.sh` | **yes** | Finds `motion-doctrine` in this order: `$HF_SKILLS_DIR`; the bundle named by `.skills-dir` (written by `new-project.py`); `.claude/skills` or `.agents/skills` in the project folder and each parent folder, except `/`; then the home folder (`~/.claude/skills` or `~/.agents/skills`) |
| `render-colab.py` | **yes** | Run from the skill via `python "<skill>/scripts/render-colab.py" "<project>"`; it is not copied into each project. Uses a temporary Colab T4 session by default. `--seconds <n>` limits duration, `-o <file>` sets output, `--dry-run` prints the plan, and `--local` uses software WebGL without browser GPU. |
| `edit_helpers.py` | **yes** | — import it; see below |
| `audit-sync.py` | **yes** | — |
| `paper-foley.mjs` | **yes** | — maintainers only, not copied into projects: `node scripts/paper-foley.mjs` renders the papercraft `sfx-flap.mp3`, `sfx-slap.mp3`, and `sfx-rustle.mp3` into `assets/papercraft/audio/` from the bundled skill's `paper-sound.js`; needs `ffmpeg` |
| `synth-sfx.py` | **yes** | a synthesised palette, for pieces that do not use the cue files |

## Checks and renders

`render-colab.py` accepts a built project directory. Run it from the skill because
`new-project.py` does not copy it into each project's `scripts/`. Its default path requests a Colab T4
session. Use `--seconds 5` for a short render or `--dry-run` to inspect the commands. `--local` selects
the software WebGL fallback.

Neon3d projects receive `vignettes.json`, `vignettes/`, and a sample `SCRIPT.md` at the project root, plus
the local Three.js runtime, bloom passes, and the neon kit. Build them with `bash scripts/make.sh` too.
`build.py` prints the vignette table and rejects bad anchors, missing modules, banned APIs, a fly
without `portal()`, a cut outside silence, and more than 3 flashes in 1 s. See the
[neon3d theme guide](../references/themes/neon3d.md).
[`tests/neon3d-check.mjs`](https://github.com/sitien173/scene-flow/blob/main/tests/neon3d-check.mjs) checks determinism, blank frames, and
layout in a built project. Set `CHROME_PATH` to `chrome-headless-shell` and pass the built project directory.

Toon3d projects receive the same root files plus `look.json` and the toon kit. `build.py` also rejects a
transition kind other than `cut`, `move`, or `light`, out-of-range durations, a first vignette that does not
open with the crane, and bad `sfx` rows. It writes a swoosh per hard cut and the rationed pops as ledger cues
for `add-sfx.py`. See the [toon3d theme guide](../references/themes/toon3d.md).

Macro3d projects receive the same root files plus `look.json`, the macro3d kit and fonts, and the theme's `bed.mp3` and
`sfx-boom.mp3` in `assets/audio/`. `build.py` rejects a transition kind other than `open`, `cut`, `push`, `dissolve`,
`iris`, `zoom`, `defocus`, or `blowout`, out-of-range durations, a first vignette that does not open with `open`, and bad
`sfx` rows. It writes the rationed booms as ledger cues for `add-sfx.py`. `karaoke.py` writes plain caption cards with
no word lighting. See the [macro3d theme guide](../references/themes/macro3d.md).

Papercraft projects receive the same root files plus `look.json`, the vendored three.js, the papercraft kit and its `LICENSE`,
and the theme's `sfx-flap.mp3`, `sfx-slap.mp3`, and `sfx-rustle.mp3` in `assets/audio/`. `build.py` rejects a transition kind
other than `open`, `glide`, `fold`, or `cut`, out-of-range durations, a first vignette that does not open with `open`, and bad
`sfx` rows, including two author rows closer than 0.5 s. It writes the flap and slap of each transition as ledger cues for
`add-sfx.py` and drops an automatic cue closer than 0.5 s to another sound. See the [papercraft theme guide](../references/themes/papercraft.md).

## Patching an index.html the author has previewed

Studio rewrites every tag when the preview opens. If the author edited in Studio, never match HTML by
literal text — and do not rebuild over their edits:

```python
import sys; sys.path.insert(0, "scripts")
from edit_helpers import Doc

d = Doc("index.html")
d.replace_el("h-title", '          <div class="pad" id="h-title" style="top:500px;">…</div>')
d.drop_el("e-cursor")
d.retop("e-card", 640)
d.sub(".kc { bottom:196px; }", ".kc { bottom:240px; }")   # CSS / <script> only
d.save()
```

Write the patch as a file with the Write tool — never a heredoc or `python -c` (a `\b` in a regex
became a literal backspace byte twice).
