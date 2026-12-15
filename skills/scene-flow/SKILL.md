---
name: scene-flow
description: >-
  Build a narrated video in HyperFrames, a vertical short (TikTok, Reels, Shorts; 1080x1920) or a
  YouTube long-form video (16:9; 1920x1080), from a script and a voiceover, with picture and voice in sync to the syllable. The voice can be the author's
  recording, a TTS API, or VieNeu-TTS on a local GPU or a Colab server. Use a bundled style template for every new video. Ships the project template, pipeline, and assets. Use it for ANY
  narrated short: when the author sends a script to make into a video, says "làm video",
  "tạo video tiktok", "đây là file audio nói", "đây là voice", "giọng đọc", "tôi sẽ thu âm",
  sends a .wav or .mp3 of narration, asks to learn the previous video's style ("học phong cách
  video trước"), says voice and picture do not line up ("chưa khớp", "hình nhanh hơn voice",
  "mất voice"), or asks to post a render via Postiz. Load it before designing the first frame.
license: Apache-2.0
compatibility: Requires Node 22.19+, Python 3.10+ with the packages in requirements.txt, ffmpeg on PATH, and for ASR and TTS either a Colab server started with scripts/colab-session.py up, or whisper.cpp and vieneu on a local NVIDIA GPU or Apple Silicon, per scripts/gpu-check.py. Optional Blender 4.2+ for detailed 3D models. Optional Postiz publishing needs POSTIZ_URL and POSTIZ_API_KEY in ~/.config/scene-flow/.env.
---

# Narrated video engine

For every new video, invoke `style-sampling` and follow its sole order of work in
[remix.md](../style-sampling/references/remix.md). The author selects a bundled template and
series; there is no default. This skill supplies the shared engine and references.

| Task | Reference |
|---|---|
| New video | `style-sampling`, [remix.md](../style-sampling/references/remix.md) |
| Channel setup | `scene-flow-channel` |
| Topics, script, facts, captions, new template | `style-sampling/references/topics.md`, `script.md`, `facts.md`, `post-captions.md`, `new-template.md` |
| Storyboard and review | `hyperframes/references/storyboard.md`, `storyboard-format.md`, `spec.md`, `review.md` |
| Compose and model | selected series guides, `hyperframes/references/types/3d.md`, `types/character.md`, `runtimes.md`, `3dviz-pro-max` |
| Align, mix, verify | [alignment.md](references/alignment.md), [audio-mix.md](references/audio-mix.md), [verification.md](references/verification.md) |
| Media and motion | [style.md](references/style.md), `media-use`, `real-sfx`, `motion-doctrine` |

The author preference file is the nearest `AGENTS.md` above the project. Per-video feedback
belongs in the project's `CLAUDE.md`. General rules are in [style.md](references/style.md).

## Setup

Install `pip install -r requirements.txt` (numpy, Pillow). Run `npx --yes hyperframes@0.10.45 doctor` once per machine; HyperFrames runs through `npx`, pinned in each project's `package.json`, and the first run downloads headless Chrome. Stop if Node, ffmpeg, ffprobe, or Chrome fails. Ignore the upgrade notice and the optional engines Kokoro and MusicGen.

Credentials and machine config live only in `~/.config/scene-flow/.env` (mode 600, one `NAME=value` per line), read through `scripts/settings.py`; scripts never read them from environment variables. The author adds each key to that file. Never ask for a key in chat, never print the file or a key, and never copy a key into a project. If the author pastes a key into chat, do not use it: ask them to add it to the file and tell them once to rotate it.

Run `python "<skill>/scripts/gpu-check.py"` once per machine. On `recommendation: local`, an NVIDIA GPU or Apple Silicon was found: suggest local speech to the author before any Colab session, for example "Máy bạn có GPU, dùng whisper.cpp và VieNeu-TTS ngay trên máy thay vì Colab nhé?", and give the install steps it prints. Once the author picks local and the steps are done, use `asr.py --local` and `tts.py --provider local`. On `recommendation: colab`, the Colab server covers speech.

## What ships with this skill

`template/` contains shared starter files, `scripts/` the engine pipeline,
`references/` the shared guidance, `author/` the optional author preferences starter,
and `assets/fonts/` the licensed fonts. The chosen style template supplies its kit.
See [scripts/README.md](scripts/README.md) for pipeline commands.

## Script normalization

Save an author's original script as `SCRIPT.source.md`. Write spoken words in `SCRIPT.md`,
one sentence per line, preserving their order and wording. Remove visual notes, labels and
markdown; expand numbers and symbols as spoken. Preserve applicable tone, pause and nonverbal
marks as described in `scripts/scriptmd.py`. Run `python scripts/scriptmd.py SCRIPT.md`,
report changes and sentences over 20 syllables, and do not rewrite without a request. Keep
provider markup in a separate provider copy; see [voice-sources.md](references/voice-sources.md).

## Voice sources

When a script arrives without audio, offer these three options in this order. If the author says "dùng giọng AI miễn phí" or "tạo giọng luôn", go straight to option 3. The author's choice of provider is final: run its scripts without asking again, including services that charge credits and Colab sessions. The three options and their commands are in [voice-sources.md](references/voice-sources.md).

## Publishing via Postiz

Run `scripts/postiz.py` only when the author asks, and only after the author has reviewed the render. The default creates drafts. Use `--schedule <ISO 8601 with offset>` or `--now` only when the author asks for automatic publishing. This is not `npm run publish`, which uploads to HyperFrames hosting. Never add it to `make.sh` or to a render.

```bash
python scripts/postiz.py channels
python scripts/postiz.py renders/<file>.mp4 --dry-run
python scripts/postiz.py renders/<file>.mp4
```

- `POSTIZ_URL` and `POSTIZ_API_KEY` come from `~/.config/scene-flow/.env` (mode 600). Never ask the author to paste the key into the chat.
- `postiz.json` holds `caption`, `hashtags`, `ai_generated` (`true` or `false`), `youtube_title`, and `channels`. Follow `style-sampling/references/post-captions.md` for the copy.
- When `postiz-receipt.json` shows the file was already posted, `--schedule` and `--now` are refused unless `--again` is passed; a draft only warns.
- Setup: [user guide §6](https://github.com/sitien173/scene-flow/blob/main/USER-GUIDE.md#6-publishing-with-postiz).

## Recording feedback

Rules live in three tiers. The more specific tier wins.

| Tier | File | Write here when the feedback |
|---|---|---|
| Plugin | `references/style.md`, selected series guides | never; these change only through the plugin repository |
| Author | `AGENTS.md` in the folder that holds the author's projects | should apply to every future video |
| Project | `CLAUDE.md` in the project folder | applies to this video only |

- If the author does not say which tier, ask: "Áp dụng cho mọi video sau, hay chỉ video này?"
- Write one entry under the matching heading: the rule, then the reason in one line.
- To create the author file, ask the author first. Copy `<skill>/author/AGENTS.template.md` to `<projects folder>/AGENTS.md` and write `<projects folder>/CLAUDE.md` containing only `@AGENTS.md`, so Claude Code loads it in every project below. On other hosts, the remix workflow reads it. Never create it in the home folder or the filesystem root.
- Never write feedback into the plugin's install folder; a plugin update overwrites it.

## Reporting plugin gaps

If an author requirement needs a change that scene-flow does not cover, make the change in the project only: its copy of `scripts/`, its `parts/`, or its kit files. Never edit the plugin's install folder; a plugin update overwrites it. Then propose a plugin issue, so a later version covers the case.

1. Confirm that the project change works.
2. Draft the issue in the shape of the repository's issue form. Use a feature request for a missing capability, with `Problem`, `Proposed change`, and `Alternatives considered`. Use a bug report for behavior that differs from this skill or its references, with the agent host, the scene-flow version from `<plugin>/plugin.json`, the template and series, the steps, the expected and actual result, and the output.
3. Describe the requirement in general terms and include the diff of the project change. Leave out keys, tokens, voiceover files, the full script, and personal data.
4. Show the draft and ask: "Mình gửi đề xuất này lên repo scene-flow nhé?" Send nothing before the author agrees.
5. If the author agrees and `gh auth status` succeeds, run `gh issue create --repo sitien173/scene-flow --title "<title>" --label enhancement --body-file <draft>`, or `--label bug` for a bug report, and give the author the issue URL. Otherwise, give the author the draft and https://github.com/sitien173/scene-flow/issues/new/choose.

## Hard rules

- **Never render unasked.** Snapshots answer picture questions in seconds; a render takes minutes.
- **`npm run check` checks structure only**, not layout or sync.
- **Never verify sync against captions.** Captions and cues share one timing model. Use `scripts/audit-sync.py`, a rare-word check, or the author's ears ([verification.md](references/verification.md)).
- **Read [traps.md](references/traps.md) before composing.** It covers hidden scenes, `autoAlpha` on seek, timed `<video>` nesting, z-order, and shell escaping.
- **Studio rewrites `index.html` on preview load.** Edit `parts/` and rebuild with `make.sh`. For a file the author edited in Studio, patch through `scripts/edit_helpers.py` (`replace_el`, `retop`, `sub`). Write patch scripts with the file-editing tool, never with shell heredocs or `python -c`.
- **Keys and tokens never enter a project file, a video, or the chat output.**
- **Bundled skills stay in the plugin.** Use the copies under `<plugin>/skills/`, such as `hyperframes`, `media-use`, and `real-sfx`, even if a global copy exists. Never run `hyperframes skills`, `skills update`, or `npx skills add`, and pass `--skip-skills` to `hyperframes init`. The plugin update installs newer skills.

## Reading author feedback

Take it literally and find which case it is; the fixes are opposite.

| The author says | Meaning | Fix |
|---|---|---|
| "hình nhanh hơn voice" | cues fire before their words | the map, or the cue's position |
| "lướt qua nhanh quá" | too little screen time | the duration, or cut something |
| "chưa đẹp", "nhỏ quá" | a style miss | re-read style.md §3 and §4 |
| "chưa thể hiện được nội dung" | skeleton where substance was needed | real phrases, style.md §4 |

Reporting the wrong one as fixed is worse than not fixing it. After two attempts that do not land, stop patching and question the approach.
