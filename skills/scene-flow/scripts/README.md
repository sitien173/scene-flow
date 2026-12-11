# The pipeline scripts

`new-project.py` copies these into a project's `scripts/`; run them from the project root. They read
and write project files in the working directory (`SCRIPT.md`, `beats.json`, `asr-words.json`,
`vo-alignment.json`, `syl-times.json`, `src/manifest.json`, `ledger.json`).

## Themes and project branding

`new-project.py` requires `--theme neon3d|toon3d|cleanui`; there is no default theme. It copies the selected theme into
the project's `src/`, records the theme in `meta.json`, and copies that theme's assets. Any other `--theme` value stops
`new-project.py` with an argparse `invalid choice` error. An older project without a `theme` value builds as neon3d.
`build.py` and `karaoke.py` give two diagnostics for a `theme` value in `meta.json` that is not one of the three.
A name that an earlier release removed stops with `theme <name> was removed; only neon3d, toon3d and cleanui are supported`.
Any other name stops with `unknown theme: <name>`. In `build.py`, `BRAND_NAME` defaults to `Soi Repo`
and `BRAND_LOGO` is empty, so the end card shows no logo.
`SLOGAN` starts as `Slogan của bạn`. On every build, the nearest `brand/brand.json` above the project, the channel's brand file,
overrides all three; `build.py` prints the values it used.

## Project layout and manifest

`new-project.py` makes this folder. Python is the timing compiler and React is the only place where scenes are written.

```text
<project>/
  package.json          exact pins: remotion, @remotion/cli, @remotion/gsap, @remotion/three, and the other packages
  remotion.config.ts    public dir ./assets and the WebGL backend (SF_GL, default swangle)
  src/
    index.ts            registerRoot(Root)
    Root.tsx            one <Composition id="main">: size, fps and frames from manifest.json
    manifest.json       written by build.py, karaoke.py, add-sfx.py; never edited by hand
    Video.tsx           one <Sequence> per scene, the captions, the seams, the <Audio> elements
    scenes/<id>.tsx     written by the agent; SCENES in scenes/index.ts maps a scene id to its component
    vignettes/<id>.tsx  neon3d and toon3d only; VIGNETTES in vignettes/index.ts maps an id to its component
    theme/              copied from template/themes/<theme>/: Stage, Captions, EndCard, Seams, theme.css, kit/
  assets/               voice, sfx mix, bed, fonts, logos, media; read through staticFile()
  SCRIPT.md, meta.json, look.json, cues.json or vignettes.json, pronounce.json
  scripts/              the Python pipeline, check.mjs, snapshot.mjs
  .agents/skills/       the Remotion skills that npx remotion skills add installs
```

- **The manifest.** `src/manifest.json` holds `version`, `fps`, `width`, `height`, `end`, and these keys: `scenes` (`id`, `start`, `end`), `t` (cue name to seconds), `seams`, `captions` (units with their start times), `audio` (`src`, `start`, `volume`, `loop`; `src` is relative to `assets/`), `look`, `brand`, and `theme` (cleanui slides, bands and media, or the neon3d and toon3d vignette rows). Every time is in recorded seconds. `Math.round(seconds * fps)` turns a time into a frame, in `src/lib/time.ts`.
- **`useCue(name)`.** `src/lib/cue.tsx` returns the cue time in seconds from the start of the scene that calls it. A name that the manifest lacks throws an error that names the cue and the scene. Call hooks a fixed number of times: for a list, call `useCues([...])` once, and never call `useCue` inside a condition or a `.map()`. Cue names come from `cues.json` beats or from `vignettes.json`; never type a time.
- **The theme contract.** A theme gives `Video.tsx` four components in `src/theme/`. `Stage.tsx` wraps the video: it loads the fonts behind `delayRender()` and sets the look colors as CSS variables from `manifest.look`. `Captions.tsx` draws `manifest.captions`. `EndCard.tsx` is the scene `ec`, from `manifest.brand`. `Seams.tsx` turns `manifest.seams` into motion. The guide for each theme lists what else it holds.
- **Motion.** A cleanui scene animates elements with GSAP inside `useGsapTimeline()` from `@remotion/gsap`, through the helpers in `theme/kit/motion.ts`. A neon3d or toon3d vignette is a React Three Fiber component that reads the frame. GSAP positions stay in seconds. A frame depends only on its time.

## The pipeline

```bash
python "<skill>/scripts/new-project.py" "<folder>" --name "Tên video" --voice "<recording>" --theme <theme>
cd "<folder>"
python scripts/asr.py small              # -> asr-words.json
python scripts/plan-beats.py             # -> beats.json (scaffold for the aligner only)
python scripts/align-asr.py              # -> vo-alignment.json, syl-times.json, cut points in silence
python scripts/make-media.py             # the author's clips retimed + blurred, page stills
# ... author src/scenes/ at the syllable times, set SC & co. in build.py ...
bash scripts/make.sh                     # build.py -> karaoke.py -> add-sfx.py -> lint.py; writes src/manifest.json
npm run check                            # scripts/check.mjs
node scripts/snapshot.mjs --at 0.5,2.4 -o snapshots
npx remotion studio                      # preview; render with: npx remotion render main renders/<name>.mp4
```

## What each one is

| script | generic? | edit per project |
|---|---|---|
| `new-project.py` | **yes** | — run from the skill: shared template + selected theme + scripts + assets into a new folder; `--theme neon3d|toon3d|cleanui` (required); `--format 9x16|16x9`, default 9x16, 16x9 for every theme |
| `prep-voice.py` | **yes** | `--tempo` only when the author chooses a faster read |
| `tts.py` | **yes** | — Vietnamese voice from SCRIPT.md via VieNeu-TTS on Colab, or on this machine with `--provider local`: default voice Hải Đăng, `--voice <preset>`, `--ref <clip.wav>`, `--list`; or via Vibi with `--provider vibi` (`VIBI_API_KEY` from `.env`, `--voice <ElevenLabs id>`, `--lang`, `--model`); or via the ElevenLabs API with `--provider elevenlabs` (`ELEVENLABS_API_KEY` from `.env`, same options plus `--list`); sends the provider copy `voice/elevenlabs.md` or `voice/vieneu.md` when it exists, checked word by word against SCRIPT.md, else plain sentences; applies `[pause]` lines; levels it with prep-voice.py |
| `asr.py` | mostly | `language="vi"`; model as argv (`small`, `medium`) via OpenAI Whisper on Colab. With `--local`, calls `whisper-cli` directly, from `WHISPER_CLI_PATH` in settings or from PATH, and writes the same `asr-words.json`. Put the multilingual model at `models/ggml-<name>.bin` or pass its `.bin` path as the model argument |
| `gpu-check.py` | **yes** | — run from the skill: finds an NVIDIA GPU or Apple Silicon, whisper-cli, and vieneu; prints `recommendation: local` or `colab` and the missing install steps |
| `scriptmd.py` | **yes** | — reads `SCRIPT.md` for `tts.py` and `plan-beats.py`: one sentence per plain line, an optional leading `[tense]`, `[normal]`, or `[calm]` tone mark, `[pause:0.6s]` lines for the silence after a sentence, and `[laugh]`, `[sigh]`, `[clear-throat]` cues inside a sentence, with `[cười]`, `[thở dài]`, `[hắng giọng]` read as the same cues. All marks are intent only. `read_voice()` checks a provider copy word by word against SCRIPT.md. Any other unknown `[mark]` stops the run, as do markdown, timestamps, beat labels, list numbers, or a script that is only a table; `python scripts/scriptmd.py SCRIPT.md` prints the sentences |
| `settings.py` | **yes** | — reads credentials and machine config from `~/.config/scene-flow/.env` (mode 600) for every script; environment variables are never read. `python scripts/settings.py NAME` prints one value for a shell pipe |
| `colab.py` | **yes** | — shared client for the Colab speech and media servers (reads `COLAB_URL` and `COLAB_TOKEN` from `.env`, else the session file `colab-session.py up` writes) |
| `colab-session.py` | **yes** | — run from the skill: `up` starts a T4 Colab session running `colab/server.py` through the `colab` CLI, or `colab/media_server.py` with `--server media [--models image|video|all]`; one server at a time, shared by every project folder on this machine. `status`, `down` stops it and deletes the session file. Switching servers and `down` refuse while another folder used the server in the last 10 minutes or a job runs, unless `--force`; a lock file serializes `up` and `down` |
| `gen-media.py` | **yes** | — `image|video "<prompt>" -o <file>` on the Colab media server; `--width`, `--height`, `--seed`, `--steps`, and for video `--frames`, `--fps`, `--cfg`, `--negative`; prints the file and the seed |
| `stock.py` | **yes** | — free stock photos: `search "<english query>"` queries Pexels, then Pixabay (`PEXELS_API_KEY`, `PIXABAY_API_KEY` from `.env`; a provider without a key is skipped), or one provider with `--provider pexels|pixabay|unsplash` (`UNSPLASH_ACCESS_KEY`); `--orientation` defaults to the `meta.json` format, `--count` 3 to 30; writes `research/stock/<query>/candidates.json` and a numbered `sheet.jpg`, and caches responses for 24 h in `research/stock/cache/`. `get <provider>:<id> [--name <slug>]` downloads the pick to `research/stock/`, calls the Unsplash `download_location`, and adds the licence and credit line to `assets/SOURCES.md` |
| `dither/dither.mjs` | no | run from the skill as `node "<skill>/scripts/dither/dither.mjs" -i <in> -o <out>`: error-diffusion dither for a picture or an MP4, with `--algorithm`, `--palette` (2 to 6 `#rrggbb` colors), `--point-size`, `--brightness`, `--contrast`, `--detail`, `--json`. It needs ffmpeg and ffprobe and is not copied into a project. Copy the output into `assets/` and record its `assets/` path in `assets/SOURCES.md`. Copied from the heygen-com/hyperframes `media-use` skill under Apache License 2.0, with a header added and the help text and `next:` hint changed (see `THIRD_PARTY_NOTICES.md` and `skills/LICENSE-hyperframes`) |
| `postiz.py` | **yes** | — optional: uploads a finished render and creates a Postiz post (reads `POSTIZ_URL` and `POSTIZ_API_KEY` from `.env`); run only when the author asks |
| `plan-beats.py` | no | the `SCENES` table — sentence ranges per scene |
| `align-asr.py` | **yes** | — matches the script to `asr-words.json` once: writes `vo-alignment.json` and `syl-times.json`, moves syllable starts out of silence, and prints the silent stretch at every sentence gap; `-q` skips the per-syllable listing |
| `make-media.py` | engine yes | the `CLIPS` and `CROPS` lists (segments, crops, blur boxes) |
| `cdp.mjs` | **yes** | — `shot <url> <out.png> [--w --h --dpr --wait --js --clip --pad]`, `eval <url> <out.txt> --expr`, `page <url> <out.webp> --targets "name=selector,..." [--json --max-h --wait]` |
| `check.mjs` | **yes** | — `npm run check` or `node scripts/check.mjs [--at <s,...>] [--scene <id>]` |
| `snapshot.mjs` | **yes** | — `node scripts/snapshot.mjs --at <s,...> [--zoom <selector>] -o <dir>` |
| `manifest.py` | **yes** | — reads and writes `src/manifest.json` for `build.py`, `karaoke.py`, and `add-sfx.py`; `load()` stops with "run build.py first" when the manifest is missing |
| `look.py` | **yes** | — loads and checks `look.json` for `build.py` and `karaoke.py`; colors are `#RRGGBB` or another role name |
| `build.py` | mostly | `SC` (cuts), `BRAND_NAME`, `BRAND_LOGO`, `SLOGAN`. Writes a new `src/manifest.json` and `ledger.json`. On neon3d and toon3d it needs `src/vignettes/<id>.tsx` for each row of `vignettes.json`, and the vignette before a `fly` row must export `PORTAL_COLOR` |
| `karaoke.py` | mostly | `SIDES`, `SKIP`; add `COMPOUNDS` for new two-syllable words. Writes the manifest `captions` key only |
| `add-sfx.py` | mostly | `RISER`, `LASER`, `CLICK`, `POP`, `EXTRA`, `BED`. Duration and swooshes are read from the files. Every laser, ledger cues included, is led by 0.05 s. Writes `sfx-mix.mp3`, the bed loop, and the manifest `audio` key only Warns on pops closer than 3 s or within 0.5 s of a swoosh, except the end-card pop |
| `lint.py` | **yes** | — run last by `make.sh`. Checks the manifest version, scene and vignette ease names, GSAP tween callbacks, nondeterministic APIs, and literal cue names in `src/scenes/` and `src/vignettes/`; raw hex colors and font sizes under 40 px warn. A manifest version that does not match the theme code stops the build: run `make.sh` again |
| `sfx-gain.py` | **yes** | — gain for a new sound file from its measured mean: `--cue thud|swoosh|pop|pop-soft|click|bed` or `--target <dB>`; `--seconds <n>` measures only the first n seconds |
| `make.sh` | **yes** | Runs `build.py`, `karaoke.py`, `add-sfx.py`, and `lint.py` in this order from the project root. `karaoke.py` and `add-sfx.py` stop and say that the manifest is missing when `build.py` has not run |
| `render-colab.py` | **yes** | Run from the skill via `python "<skill>/scripts/render-colab.py" "<project>"`; it is not copied into each project. Uses a temporary Colab T4 session by default. `--seconds <n>` limits duration, `-o <file>` sets output, `--dry-run` prints the plan, and `--local` renders on this machine instead. It uploads only files by location and type: `package.json`, `package-lock.json`, `tsconfig.json`, and `remotion.config.ts` at the project root; under `src/`, files ending in `.ts`, `.tsx`, `.js`, `.mjs`, `.cjs`, `.jsx`, or `.css`, plus `src/manifest.json`; under `assets/` and `public/`, audio, image, video, font, and model files (`.glb`, `.gltf`, `.bin`) and files named `model.json`. It never enters `.git`, `node_modules`, `.ssh`, `.aws`, `.gnupg`, or a folder named `.env` or starting with `.env`. It never uploads a symbolic link or a file named `.env`, `.env.*`, `.npmrc`, `.netrc`, `.pypirc`, `*.pem`, `*.key`, `*.p12`, `*.pfx`, `*.jks`, `id_rsa*`, `id_ed25519*`, or `id_ecdsa*`. It prints every skipped path to stderr. Before it starts a session, a real run stops with the exact paths if any other file is under `src/` (move data into `assets/` or remove it), or if `src/manifest.json` names audio, a brand logo, or other media that is not in the upload. `--dry-run` reports the same problems and returns 0. The rules look at place, suffix, and exact name only. They do not scan file contents, so a secret in an allowed file still uploads. `--local` needs Node 22.18 or later and an installed `node_modules`. It renders `main` with the CPU WebGL backend `swangle`. The Colab run uses `npm ci`. `--seconds <n>` becomes `--frames=0-<n times fps, minus 1>`. Colab itself is untested with this backend. |
| `audit-sync.py` | **yes** | — `python scripts/audit-sync.py [from [to]]` lists each cue time of `src/manifest.json` key `t` with the recorded sentence, the scene, and the ASR word heard there. It stops with an error when the manifest or `vo-alignment.json` is missing |
| `synth-sfx.py` | **yes** | a synthesised palette, for pieces that do not use the cue files |

## Checks and renders

`npm run check` measures visible text for safe zones, overflow, overlap,
rendered size under 40 px, and computed flat-color contrast below 4.5:1. It samples 0.3 seconds
after each scene starts, each scene midpoint, and both sides of each seam. It checks the manifest's
exit target on the frame before the cut and entry target on the cut frame. Use `--at` to select
specific seconds instead, and `--scene` to limit the samples to one scene. In 16:9, mark subtitle
text with `data-caption="subtitle"` for the separate subtitle safe zone.

`node scripts/snapshot.mjs --at 0.5,2.4 -o snapshots` writes `0.5.png` and `2.4.png`.
With `--zoom "#ec-brand"` and an `--at` time inside the end card, it uses FFmpeg to crop each still to the element's visible box. The selector must exist at that time, and `--at` and `-o` are required.
Both tools use `CHROME_PATH` from `~/.config/scene-flow/.env`, then the downloaded Remotion browser.
If no browser is installed, run `npx remotion browser ensure` in the project. The
check serves its bundle locally and does not download a browser or request remote media.

`render-colab.py` accepts a built project directory. Run it from the skill because
`new-project.py` does not copy it into each project's `scripts/`. Its default path requests a Colab T4
session. Use `--seconds 5` for a short render or `--dry-run` to inspect the commands. `--local` renders on
this machine with the same backend.

Neon3d projects receive `vignettes.json`, `src/vignettes/`, and a sample `SCRIPT.md`, plus the neon kit in
`src/theme/kit/`. Build them with `bash scripts/make.sh` too.
`build.py` prints the vignette table and rejects bad anchors, missing vignette modules, banned APIs, a fly
without `portal()`, a cut outside silence, and more than 3 flashes in 1 s. See the
[neon3d theme guide](../references/themes/neon3d.md).
[`tests/render-smoke.sh`](https://github.com/sitien173/scene-flow/blob/main/tests/render-smoke.sh) builds a sample project, renders
3 fixed frames forward and in reverse, compares their hashes, seeks one canvas across a transition, and runs `check.mjs`.

Toon3d projects receive the same root files plus `look.json` and the toon kit in `src/theme/kit/`. `build.py` also rejects a
transition kind other than `cut`, `move`, or `light`, out-of-range durations, a first vignette that does not
open with the crane, and bad `sfx` rows. It writes a swoosh per hard cut and the rationed pops as ledger cues
for `add-sfx.py`. See the [toon3d theme guide](../references/themes/toon3d.md).
