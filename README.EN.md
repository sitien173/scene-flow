# scene-flow: narrated videos with Claude

[![CI](https://github.com/sitien173/scene-flow/actions/workflows/ci.yml/badge.svg)](https://github.com/sitien173/scene-flow/actions/workflows/ci.yml)
[![License](https://img.shields.io/badge/license-Apache--2.0-blue.svg)](LICENSE)

[Tiếng Việt](README.md)

scene-flow turns a script and a voice recording into a 9:16 video for TikTok, Reels, and YouTube Shorts, or a 16:9 video for YouTube. Pictures, captions, and sound effects follow the voice word by word. You describe the video in plain language, review it in your browser, and ask for changes until you are happy. Claude exports the MP4 only when you ask.

## Prepare your channel first

Prepare these once and every video on your channel carries the same identity. Anything you skip falls back to a built-in default, so you can still make your first video right away.

### 1. Channel logo

Make a logo with an image tool or design it yourself. An SVG file, or a square PNG with a transparent background, works best. The logo appears on the end card of every video, next to the channel name and the slogan.

Claude never draws a logo. The logo always comes from the file you provide. Without one, the end card uses the template logo for now.

### 2. Voice

Pick one voice and keep it for every video on the channel. scene-flow supports four voice sources:

| Voice source | What you need | Default voice |
|---|---|---|
| Your own recording | A microphone and a quiet room. This is the most distinctive choice. | None |
| Vibi, ElevenLabs voices | A `VIBI_API_KEY` line in `~/.config/scene-flow/.env`. Vibi charges credits per character of the script. | Quang Toan |
| ElevenLabs API | An `ELEVENLABS_API_KEY` line in `~/.config/scene-flow/.env`. ElevenLabs charges credits per character of the script. | Quang Toan |
| VieNeu-TTS on Google Colab | The `colab` command signed in to your Google account. No per-character charge, but it uses Colab compute units. | Hải Đăng |

If you are not sure which voice to use, just pick a source and scene-flow uses that source's default voice. For an AI voice that sounds like you, ask Claude to clone it from a sample recording. Clone only your own voice or the voice of someone who has agreed. Details are in [Choose a voice](#2-voice).

### 3. Sound

Pick a music bed and a level of sound effects for your channel. The music bed can be any track; Claude measures it and levels it under the voice. Use only music you have the right to use. Say whether you want more or fewer sound effects.

Select licensed sound effects and music through `media-use` or `real-sfx`. Follow the
selected series sound guide and credit licensed audio in the post description.

### 4. Visual look

Choose a bundled style template and series for each video. There is no default:

| Template and series | Suitable for |
|---|---|
| `tech-explainers/neon-vignettes` | Neon 3D technology explainers |
| `everyday-science/how-things-work` | 3D science explainers |
| `ai-workflow-explainers/tool-workflows` | AI tools and software walkthroughs |
| `paper-explainers/research-papers` | Editorial diagram explainers of research papers and AI mechanisms |

### 5. Real pictures and footage

Use real pictures and footage instead of text. Record your screen while you use a tool. Claude trims the clips, retimes them, and blurs private data. Send a web link and Claude captures the page. Product logos always come from official files. For pictures of an idea, Claude prefers licensed stock and makes AI images only when no stock fits, on the Colab media server or with an image tool in the agent session.

### 6. Branding and voice of the channel

Choose your channel name, the slogan on the end card, how you address viewers, a fixed opening or closing line, and a fixed set of hashtags.

The `/scene-flow:channel` command asks for these choices and writes them into the channel's `AGENTS.md`, so Claude applies them to every later video. See [A TikTok channel with many videos](#make-a-video) and [Your style](#your-style).

## Install

Open a terminal and paste one line. The installer checks each tool first and skips the ones you already have. Before installing anything, it asks you to confirm.

You need at least one coding agent installed first: Claude Code, Codex, Pi, agy, or the Antigravity IDE. The installer does not install an agent. If it finds none, it stops before doing anything else.

**Windows:** open PowerShell and run:

```powershell
irm https://raw.githubusercontent.com/sitien173/scene-flow/main/install.ps1 | iex
```

**macOS and Linux:** open Terminal and run:

```bash
curl -fsSL https://raw.githubusercontent.com/sitien173/scene-flow/main/install.sh | bash
```

The installer sets up:

| Tool | Version |
|---|---|
| Git (on Windows, includes Git Bash) | any |
| Python, with the numpy and Pillow packages | 3.10 or newer |
| Node.js | 22 or newer |
| FFmpeg | any |
| Blender, optional, for detailed 3D characters and models | 4.2 or newer |
| The scene-flow plugin, for each agent on your computer that you agree to | latest |

At the end it offers to run a HyperFrames check, which downloads the browser used to draw the video. When it finishes, open a new terminal and start your agent in the folder for your videos.

Speech recognition and the AI voice run on Google Colab. You need a Google account. Setup is in the [user guide](USER-GUIDE.md#voiceover).

### Update

The updater brings scene-flow to the latest version for each agent that already has it. It skips agents without scene-flow and prints one line per agent. Restart each updated agent afterward.

**Windows:** open PowerShell and run:

```powershell
irm https://raw.githubusercontent.com/sitien173/scene-flow/main/update.ps1 | iex
```

**macOS and Linux:** open Terminal and run:

```bash
curl -fsSL https://raw.githubusercontent.com/sitien173/scene-flow/main/update.sh | bash
```

### Install the plugin by hand

The installer adds the plugin for each agent it finds. To add it yourself, install the tools above first, then run:

| Agent | Command |
|---|---|
| Claude Code | `claude plugin marketplace add sitien173/scene-flow` then `claude plugin install scene-flow@scene-flow` |
| Codex | `codex plugin marketplace add sitien173/scene-flow` then `codex plugin add scene-flow@scene-flow` |
| Pi | `pi install https://github.com/sitien173/scene-flow` |
| agy | `git clone https://github.com/sitien173/scene-flow` then `agy plugin install scene-flow` |
| Antigravity IDE | `git clone https://github.com/sitien173/scene-flow` then run `python install-agy-ide.py` from the clone folder; see [Antigravity IDE](#antigravity-ide) |

The commands below work only in Claude Code. The same skills work in agy, the Antigravity IDE, and Codex.

#### Antigravity IDE

If you installed scene-flow with `agy plugin install`, the Antigravity IDE already loads it. Skip this section. The script refuses that folder.

Otherwise, clone the repository and run the install script from the clone folder. It needs Python 3.10 or later:

```bash
git clone https://github.com/sitien173/scene-flow
cd scene-flow
python install-agy-ide.py
```

This copies the plugin to `~/.gemini/config/plugins/scene-flow` for every workspace. To install it for one project only, pass the project folder. The plugin goes to `<project>/.agents/plugins/scene-flow`:

```bash
python install-agy-ide.py --project <project>
```

Restart the Antigravity IDE after you install, update, or uninstall.

To update, pull the clone and run the same command again:

```bash
git pull
python install-agy-ide.py
```

To uninstall, add `--uninstall`. For a project install, also pass `--project <project>`:

```bash
python install-agy-ide.py --uninstall
```

The script replaces or removes only a folder it created. It prints one line: `installed`, `updated`, `removed`, `not installed`, or `refused:` with the reason.

## Make a video

Ask your coding agent to make a narrated video and select a template and series. The
`style-sampling` skill follows its remix workflow, asks for format and voice, and guides you
through script, storyboard, review and render. Use `/scene-flow:new` in Claude Code.

For a channel, use `/scene-flow:channel` or the `scene-flow-channel` skill. The channel script
accepts a template and series, for example:

```bash
./new-video.sh my-video "My video" everyday-science/how-things-work
```

Old projects need the previous release. Existing channel folders need new copies of
`new-video.sh` and `new-video.ps1` from `skills/scene-flow-channel/templates/`. Replace the
setup placeholder with the absolute installed `skills/scene-flow` path. See the
[user guide migration table](USER-GUIDE.md#migration-and-replacement-references) for the
references replacing removed commands and sub-agents.

## Commands

Claude Code provides `new`, `channel`, `voice`, `align`, `build`, `render`, `publish` and
`share` under the `scene-flow` namespace. Other hosts invoke the corresponding skills.

## Your style

Claude saves your feedback so it does not repeat a mistake. Preferences for all your videos go in `AGENTS.md` in the folder that holds them; feedback for one video goes in that video's `CLAUDE.md`. See [Keeping feedback for later videos](USER-GUIDE.md#keeping-feedback-for-later-videos).

## License

The code and documentation use the [Apache-2.0](LICENSE) license; see [NOTICE](NOTICE). Fonts use the SIL Open Font License, icons come from [Lucide](https://lucide.dev), and logos belong to their owners. Check the audio and background licenses in [SOURCES.md](skills/scene-flow/assets/SOURCES.md) before commercial use. Sounds downloaded from Openverse are CC0 or CC BY; credit CC BY sounds in your post.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md), [SECURITY.md](SECURITY.md), and the [Code of Conduct](CODE_OF_CONDUCT.md).
