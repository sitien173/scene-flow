---
name: scene-flow
description: >-
  Build a narrated video in Remotion (React and TypeScript scenes), a vertical short (TikTok, Reels, Shorts; 1080x1920) or a
  YouTube long-form video (16:9; 1920x1080), from a script and a voiceover, with picture and voice in sync to the syllable. The voice can be the author's
  recording, a TTS API, or VieNeu-TTS on a local GPU or a Colab server. Themes: neon3d, toon3d, cleanui;
  the author picks one for every project. Ships the project template, pipeline, and assets. Use it for ANY
  narrated short: when the author sends a script to make into a video, says "làm video",
  "tạo video tiktok", "đây là file audio nói", "đây là voice", "giọng đọc", "tôi sẽ thu âm",
  sends a .wav or .mp3 of narration, asks to learn the previous video's style ("học phong cách
  video trước"), says voice and picture do not line up ("chưa khớp", "hình nhanh hơn voice",
  "mất voice"), or asks to post a render via Postiz. Load it before designing the first frame.
license: Apache-2.0
compatibility: Requires Node 22.18+, Python 3.10+ with the packages in requirements.txt, ffmpeg on PATH, and for ASR and TTS either a Colab server started with scripts/colab-session.py up, or whisper.cpp and vieneu on a local NVIDIA GPU or Apple Silicon, per scripts/gpu-check.py. Chrome for Remotion, from `CHROME_PATH` in `~/.config/scene-flow/.env` or from the browser that `npx remotion browser ensure` downloads. Optional Blender 4.2+ for detailed 3D models. Optional Postiz publishing needs POSTIZ_URL and POSTIZ_API_KEY in ~/.config/scene-flow/.env.
---

# Narrated short pipeline

Two jobs, in this order:

1. **Build what the author wants.** The rules live in three tiers: [style.md](references/style.md) with the selected theme guide, the author's style file, and the project's `CLAUDE.md`. See [Recording feedback](#recording-feedback).
2. **Put the picture exactly on the voice.** Every cue is written in recorded seconds.

`<skill>` below means this skill's folder. "The author" is the person making the video.

## Where to look and what to invoke

Read the reference before the step. In Claude Code, delegate to the listed sub-agent (`scene-flow:<name>`, shipped in this plugin's `agents/` folder). In agy and the Antigravity IDE, delegate to the plugin agent `<name>`. In Codex, delegate to the custom agent `scene-flow-<name>`. On other hosts, such as Pi, follow the reference yourself. Pick the model per [Sub-agent models](#sub-agent-models).

| Task | Read | Invoke |
|---|---|---|
| Set up a channel folder for many videos, or suggest channel ideas | none | skill `scene-flow-channel` |
| Find a video topic | none | sub-agent `topic-scout` |
| Write or revise `SCRIPT.md` | [style.md §8 and §9](references/style.md#9-the-script) | sub-agent `script-writer` |
| Fact-check the script | [style.md §8](references/style.md#8-content-and-accuracy) | sub-agent `fact-checker` |
| Plan scenes and visuals | [style.md §3 to §6](references/style.md), theme guide | sub-agent `storyboard` |
| Align voice to script | [alignment.md](references/alignment.md) | none |
| Get stock, images, icons | [style.md §5](references/style.md#5-real-media) | `scripts/stock.py` |
| Dither or halftone an image | [style.md §5](references/style.md#5-real-media) | skill `media-use`, only `scripts/dither.mjs` |
| Add a sound outside the cue set | [audio-mix.md](references/audio-mix.md#sounds-outside-the-cue-set-openverse) | none |
| Find each moment in a render and place a real recorded sound effect on its exact frame | [audio-mix.md](references/audio-mix.md#real-recorded-sounds-on-each-moment-real-sfx) | skill `real-sfx` |
| Compose scenes in `src/scenes/` | theme guide, [traps.md](references/traps.md) | the Remotion skills in the project's `.agents/skills/`, and skill `motion-doctrine` for the motion law, which routes to `cut-the-curve`, `seam-craft`, `oversized-cursor` |
| Build or reuse a 3D character or object for neon3d or toon3d | theme guide, "Models" section: [neon3d.md](references/themes/neon3d.md), [toon3d.md](references/themes/toon3d.md) | sub-agent `model-builder`, which uses skill `3dviz-pro-max` |
| Compose 3D vignettes for neon3d or toon3d | theme guide, [traps.md](references/traps.md) | sub-agent `scene-composer` |
| Build cleanui scenes, components, and the mascot | [cleanui.md](references/themes/cleanui.md), "Components" | none |
| Snapshot, preview, render | [verification.md](references/verification.md) | the Remotion skills in the project's `.agents/skills/` |
| Review motion, consistency, and sync in a built video | [verification.md](references/verification.md), skill `motion-doctrine` | sub-agent `video-reviewer` |
| Mix audio | [audio-mix.md](references/audio-mix.md) | none |
| Write post caption and hashtags | none | sub-agent `caption-writer` |
| Share a reviewed render to the community showcase | [showcase.md](references/showcase.md) | none |
| Clone a reference video into a new theme | all theme guides | sub-agent `theme-designer` |
| Break down how a reference video was made, or write its VIDEO.md package for `theme-designer` | none | skill `rea-video` |

Theme guides: [neon3d.md](references/themes/neon3d.md), [toon3d.md](references/themes/toon3d.md), [cleanui.md](references/themes/cleanui.md).

`motion-doctrine`, `cut-the-curve`, `seam-craft`, and `oversized-cursor` teach the motion law: how an exit decides the next entry, and how a cut lands. Take the law only. Their scripts and markup examples do not apply to a Remotion project: `src/manifest.json` holds the seam rows, `src/theme/Seams.tsx` turns them into motion, and `check.mjs` measures each seam at its frames.

### Sub-agent models

Every sub-agent inherits the session's model unless the call names one. Name a cheaper model for routine work:

| Sub-agent | Claude Code, Agent tool `model` | Codex, stated in the request | agy |
|---|---|---|---|
| `caption-writer` | `haiku` | `gpt-6-luna`, reasoning effort `high` | `flash`, set in the agent file |
| `topic-scout`, `storyboard`, `scene-composer`, `model-builder`, `video-reviewer` | `sonnet` | `gpt-6.2-sol` | `flash`, set in the agent file |
| `script-writer`, `fact-checker`, `theme-designer` | none | none | inherit |

- Only step down. When the session already runs the listed model or a cheaper one, name none.
- The author's choice wins. When the author names a model for the session or a sub-agent, use it.
- When a sub-agent's result fails its check or the author rejects it, run it again once with no model named.
- In Codex, name none when the author's plan or client does not offer the listed model.

## Setup

Install `pip install -r requirements.txt` (numpy, Pillow). `new-project.py` runs `npm install` in the new project, which installs Remotion `4.0.549` and the other pinned packages, and then runs `npx remotion skills add` to install the Remotion agent skills in the project. If that step fails, it warns and prints the command to run again. Run `npx remotion browser ensure` in the project if the scripts find no Chrome. Node.js 22.18 or later is required. Stop if Node, ffmpeg, ffprobe, or Chrome fails.

**Remotion license.** Remotion has its own license. The Free License covers an individual, a team of up to 3 people, a non-profit (some kinds need written permission), and evaluation. Others need a Company License. Check eligibility at https://www.remotion.dev/docs/license/faq. Give no legal advice. Tell the author this once, when you create the first project. The plugin shows no install prompt.

Credentials and machine config live only in `~/.config/scene-flow/.env` (mode 600, one `NAME=value` per line), read through `scripts/settings.py`; scripts never read them from environment variables. The author adds each key to that file. Never ask for a key in chat, never print the file or a key, and never copy a key into a project. If the author pastes a key into chat, do not use it: ask them to add it to the file and tell them once to rotate it.

Run `python "<skill>/scripts/gpu-check.py"` once per machine. On `recommendation: local`, an NVIDIA GPU or Apple Silicon was found: suggest local speech to the author before any Colab session, for example "Máy bạn có GPU, dùng whisper.cpp và VieNeu-TTS ngay trên máy thay vì Colab nhé?", and give the install steps it prints. Once the author picks local and the steps are done, use `asr.py --local` and `tts.py --provider local`. On `recommendation: colab`, the Colab server covers speech.

## What ships with this skill

| Folder | Contents |
|---|---|
| `template/` | the shared Remotion starter (`src/`, `remotion.config.ts`, `tsconfig.json`, the pinned `package.json`), plus one folder per theme in `themes/`; `new-project.py` copies the selected theme into the project's `src/` |
| `scripts/` | the pipeline, copied into each project ([scripts/README.md](scripts/README.md)) |
| `references/` | style rules, theme guides, alignment, audio mix, verification, traps |
| `author/` | `AGENTS.template.md`, the starting author style file; not copied into projects |
| `assets/fonts/` | Be Vietnam Pro, woff2 subsets under SIL OFL |

No logo or mascot ships, and no sound file ships. The storyboard picks the bed and each sound effect for each theme, through `real-sfx` or a licensed site, and the project keeps them in `assets/audio/`. The brand logo comes from the channel's `brand/logos/`. Product marks come from their official source into the project's `assets/logos/`. The author may add a transparent `.webm`; its size and placement belong in the author's style file.

## How a project is built

Python is the timing compiler and React is the only place where scenes are written. `build.py`, `karaoke.py`, and `add-sfx.py` write `src/manifest.json`; never edit it by hand. Scenes are `src/scenes/<id>.tsx`, vignettes are `src/vignettes/<id>.tsx`, and the theme is `src/theme/`. A scene reads each cue with `useCue(name)`, in seconds from its own start. The folder layout, the manifest keys, `useCue()`, and the theme contract are in [scripts/README.md](scripts/README.md#project-layout-and-manifest).

## Order of work

1. **Read the author style, then ask for the theme.** Read `AGENTS.md` in the folder that holds the author's projects, or the nearest `AGENTS.md` above the project, such as a channel folder from the `scene-flow-channel` skill. If it is missing, ask the author whether to create it from [author/AGENTS.template.md](author/AGENTS.template.md); see [Recording feedback](#recording-feedback). There is no default theme. Before creating any project, ask which of neon3d, toon3d, or cleanui to use. Mark the latest project's theme as the suggestion only when its `meta.json` names one of these three. When it names any other theme, or none, offer the three choices with no recommendation. Never pick a theme the author has not named. Ask for the format in the same message: `9x16` for TikTok, Reels, and Shorts, or `16x9` for YouTube long-form; mark the latest project's `format` in `meta.json` as the suggestion. `16x9` exists for every theme; read [style.md §10](references/style.md#10-formats). Carry the latest project's other style choices forward.
2. **Get the script.** `SCRIPT.md` holds one sentence per plain line, exactly as spoken. `plan-beats.py` skips lines starting with `#`, `-`, `>`, or `|`, so a markdown table yields zero sentences. `SCRIPT.md` knows no TTS provider. Three optional marks, read by `scripts/scriptmd.py`, state intent and never reach alignment or captions: a leading `[tense]`, `[normal]`, or `[calm]` sets the delivery; a `[pause:0.6s]` line sets the silence after the sentence above it; and `[laugh]`, `[sigh]`, or `[clear-throat]` inside a sentence is a non-verbal cue. `scriptmd.py` also reads `[cười]`, `[thở dài]`, and `[hắng giọng]` as those three cues. Each provider's markup goes in its provider copy; see [voice-sources.md](references/voice-sources.md). `pronounce.json` beside `SCRIPT.md`, such as `{"MCP": "em xi pi"}`, respells whole words for `tts.py` only. Captions and alignment keep the `SCRIPT.md` text. Do not add a term to `pronounce.json` unless TTS mispronounces it in the generated audio or the author asks for it.

   The author may bring a script written anywhere, in any shape. Normalize it into `SCRIPT.md` before step 3, as [voice-sources.md](references/voice-sources.md#normalizing-a-script-from-another-tool) describes, and tell the author what changed.
3. **Get the voice.** If there is no recording yet, see [Voice sources](#voice-sources). Before `tts.py` runs, write the provider copy, as [voice-sources.md](references/voice-sources.md) describes.
4. **Start the project.**
   ```bash
   python "<skill>/scripts/new-project.py" "<folder>" --name "Tên video" --voice "<recording>" --theme <theme> --format <format>
   ```
   `--theme` is required and takes the author's answer from step 1. `--format` is `9x16` by default; `16x9` copies the theme's `16x9/` layout over the theme files and is written to `meta.json`. Each project keeps one format. A neon3d or toon3d project also gets `vignettes.json` and `src/vignettes/`; a cleanui project gets `cues.json`. The voice is leveled to -21.0 LUFS by plain gain (`prep-voice.py`).
5. **Align.**
   ```bash
   python scripts/asr.py small          # -> asr-words.json; add --local for local speech
   python scripts/plan-beats.py         # -> beats.json; group sentences in SCENES
   python scripts/align-asr.py          # -> vo-alignment.json, syl-times.json, cut points in silence
   ```
   Trust the map only at 90% exact match or better; below that, rerun ASR with a larger model. Cross-check distinct brand names and numbers directly in `asr-words.json`.
6. **Prepare media and models.** On neon3d and toon3d, theme kits hold only the look and the stage; every character and object the storyboard needs is a model in the project's `src/vignettes/models/`. For each model the storyboard lists, reuse it from the channel library `<channel>/library/<theme>/<name>/` by copying it into `src/vignettes/models/`, or build it. Use the sub-agent `model-builder`, or follow `agents/model-builder.md` yourself. Save a new model to the channel library only after the author agrees. The model contract is in the theme guide's "Models" section. Retime recordings and blur private data with `scripts/make-media.py`. Capture public pages with `node scripts/cdp.mjs shot <url> research/shots/x.png --w 1280 --dpr 2`. Use official logo files only; never generate or trace a logo. For pictures of an idea, use free stock through `scripts/stock.py` first, then a picture from a site that states its licence; use text-to-image on the Colab media server or an image tool in the agent session only when no stock fits; see [style.md §5](references/style.md#5-real-media).
7. **Compose.** Write each scene as `src/scenes/<id>.tsx` and register it in `src/scenes/index.ts`. Place every move on a cue from `useCue()`, which `build.py` resolves from the syllable times in `syl-times.json`. On 3D themes, compose each vignette in `src/vignettes/<id>.tsx` with the sub-agent `scene-composer`, or follow `agents/scene-composer.md` yourself. Per-project settings:

   | File | Settings |
   |---|---|
   | `look.json` | colors and background: palette roles, background kind, caption colors; see the theme guide. Change colors here, never in `theme.css` or as raw hex in scenes |
   | `scripts/build.py` | `SC` scene cuts, `BRAND_NAME`, `BRAND_LOGO`, `SLOGAN` |
   | `scripts/karaoke.py` | captions: `SIDES`, `SKIP` |
   | `scripts/add-sfx.py` | cues: `RISER`, `LASER`, `CLICK`, `POP`, `EXTRA`; gains are constants at the top of the file |

   The end card is `src/theme/EndCard.tsx`. It reads `manifest.brand`, which `build.py` fills from `BRAND_NAME`, `BRAND_LOGO`, and `SLOGAN` (placeholder `Slogan của bạn`).
8. **Build and verify.**
   ```bash
   bash scripts/make.sh
   npm run check
   node scripts/snapshot.mjs --at 0.6,4.5,9.9 -o snapshots/v1
   node scripts/snapshot.mjs --at <end-card-seconds> --zoom "#ec-brand" -o snapshots/zoom   # ec start in src/manifest.json + 0.5
   ```
   `make.sh` runs `build.py`, `karaoke.py`, `add-sfx.py`, and `lint.py`, in that order, and writes `src/manifest.json`. On neon3d and toon3d, `build.py` needs `src/vignettes/<id>.tsx` for each row. `npm run check` runs `scripts/check.mjs`: safe zones, overflow, overlap, text size, contrast, and each seam at its frames. `snapshot.mjs` wraps `npx remotion still main --frame=<n>` and takes seconds. Snapshot 0.2 to 0.4 s after every cut, and zoom on every icon. Verify sync against the recording, never against captions. Run `python scripts/audit-sync.py`. It lists each cue time with the ASR word heard there; also listen at the cue time ([verification.md](references/verification.md)). Use `vo-alignment.json` only to diagnose where a cue sits.
9. **Hand over the preview.** Start `npx remotion studio` as a background task and give the author the URL that it prints. For a long 3D video, tell the author to preview one scene at a time.
10. **Render only when the author asks.**
    ```bash
    npx remotion render main renders/<name>.mp4
    ```
    neon3d and toon3d draw with WebGL. `remotion.config.ts` sets the backend `swangle`, a CPU backend that needs no GPU. Set `SF_GL=vulkan` for a local GPU, or pass `--gl=<backend>`; [verification.md](references/verification.md#webgl-backends) lists the values. For a Colab T4 render, run `python "<skill>/scripts/render-colab.py" "<project>"`; add `--seconds 5` for a test. If the scripts find no Chrome, see the Chrome entry in [traps.md](references/traps.md).
11. **Publish only when the author asks.** See [Publishing via Postiz](#publishing-via-postiz).
12. **Offer the showcase once.** After the author has reviewed a render, ask once whether to share the project to the community showcase. Share only when the author agrees; see [showcase.md](references/showcase.md).

## Voice sources

When a script arrives without audio, offer these three options in this order. If the author says "dùng giọng AI miễn phí" or "tạo giọng luôn", go straight to option 3. The author's choice of provider is final: run its scripts without asking again, including services that charge credits and Colab sessions. The three options and their commands are in [voice-sources.md](references/voice-sources.md).

## Publishing via Postiz

Run `scripts/postiz.py` only when the author asks, and only after the author has reviewed the render. The default creates drafts. Use `--schedule <ISO 8601 with offset>` or `--now` only when the author asks for automatic publishing. Never add it to `make.sh` or to a render.

```bash
python scripts/postiz.py channels
python scripts/postiz.py renders/<file>.mp4 --dry-run
python scripts/postiz.py renders/<file>.mp4
```

- `POSTIZ_URL` and `POSTIZ_API_KEY` come from `~/.config/scene-flow/.env` (mode 600). Never ask the author to paste the key into the chat.
- `postiz.json` holds `caption`, `hashtags`, `ai_generated` (`true` or `false`), `youtube_title`, and `channels`. The `caption-writer` sub-agent drafts the copy.
- When `postiz-receipt.json` shows the file was already posted, `--schedule` and `--now` are refused unless `--again` is passed; a draft only warns.
- Setup: [user guide §6](https://github.com/sitien173/scene-flow/blob/main/USER-GUIDE.md#6-publishing-with-postiz).

## Recording feedback

Rules live in three tiers. The more specific tier wins.

| Tier | File | Write here when the feedback |
|---|---|---|
| Plugin | `references/style.md`, theme guides | never; these change only through the plugin repository |
| Author | `AGENTS.md` in the folder that holds the author's projects | should apply to every future video |
| Project | `CLAUDE.md` in the project folder | applies to this video only |

- If the author does not say which tier, ask: "Áp dụng cho mọi video sau, hay chỉ video này?"
- Write one entry under the matching heading: the rule, then the reason in one line.
- To create the author file, ask the author first. Copy `<skill>/author/AGENTS.template.md` to `<projects folder>/AGENTS.md` and write `<projects folder>/CLAUDE.md` containing only `@AGENTS.md`, so Claude Code loads it in every project below. On other hosts, step 1 of the order of work reads it. Never create it in the home folder or the filesystem root.
- Never write feedback into the plugin's install folder; a plugin update overwrites it.

## Reporting plugin gaps

If an author requirement needs a change that scene-flow does not cover, make the change in the project only: its copy of `scripts/`, its `src/`, or its theme kit files. Never edit the plugin's install folder; a plugin update overwrites it. Then propose a plugin issue, so a later version covers the case.

1. Confirm that the project change works.
2. Draft the issue in the shape of the repository's issue form. Use a feature request for a missing capability, with `Problem`, `Proposed change`, and `Alternatives considered`. Use a bug report for behavior that differs from this skill or its references, with the agent host, the scene-flow version from `<plugin>/plugin.json`, the theme, the steps, the expected and actual result, and the output.
3. Describe the requirement in general terms and include the diff of the project change. Leave out keys, tokens, voiceover files, the full script, and personal data.
4. Show the draft and ask: "Mình gửi đề xuất này lên repo scene-flow nhé?" Send nothing before the author agrees.
5. If the author agrees and `gh auth status` succeeds, run `gh issue create --repo sitien173/scene-flow --title "<title>" --label enhancement --body-file <draft>`, or `--label bug` for a bug report, and give the author the issue URL. Otherwise, give the author the draft and https://github.com/sitien173/scene-flow/issues/new/choose.

## Hard rules

- **Never render unasked.** Snapshots answer picture questions in seconds; a render takes minutes.
- **`npm run check` checks structure only**: safe zones, overflow, overlap, size, contrast, and seams. It does not judge layout quality or sync.
- **Never verify sync against captions.** Captions and cues share one timing model. Listen at the cue time, check it against `asr-words.json`, or run a rare-word check ([verification.md](references/verification.md)). `vo-alignment.json` comes from the same alignment run, so it only diagnoses where a cue sits.
- **Read [traps.md](references/traps.md) before composing.** It covers frame purity, hooks, GSAP limits, 3D seeks, z-order, and shell escaping.
- **Never edit `src/manifest.json` by hand.** The Python scripts write it, and a rebuild overwrites an edit. Change the input (`cues.json`, `vignettes.json`, `look.json`, or the settings in the scripts) and run `bash scripts/make.sh`. Edit scenes and vignettes as TSX. Write patch scripts with the file-editing tool, never with shell heredocs or `python -c`.
- **Keys and tokens never enter a project file, a video, or the chat output.**
- **Bundled skills stay in the plugin.** Use the copies under `<plugin>/skills/`, such as `media-use` and `real-sfx`, even if a global copy exists. The plugin update installs newer copies. The Remotion skills are not bundled: `new-project.py` installs them in each project with `npx remotion skills add`.
- **Cleanui has a swoosh only on hard cuts.** Its seams are set per row in `cues.json` and the theme guide overrides the every-cut rule. Read [references/themes/cleanui.md](references/themes/cleanui.md) before writing a scene or choosing a sound.

## Reading author feedback

Take it literally and find which case it is; the fixes are opposite.

| The author says | Meaning | Fix |
|---|---|---|
| "hình nhanh hơn voice" | cues fire before their words | the map, or the cue's position |
| "lướt qua nhanh quá" | too little screen time | the duration, or cut something |
| "chưa đẹp", "nhỏ quá" | a style miss | re-read style.md §3 and §4 |
| "chưa thể hiện được nội dung" | skeleton where substance was needed | real phrases, style.md §4 |

Reporting the wrong one as fixed is worse than not fixing it. After two attempts that do not land, stop patching and question the approach.
