# User Guide: AI Short Video Generator

This guide is designed for creators and non-programmers. Follow the steps in sequence. Step 1 is a one-time setup; steps 2 through 5 apply to each video project.

## 1. Installation

Run the one-line installer from the [README](README.EN.md#install). You need at least one coding agent installed first: Claude Code, Codex, Pi, agy, or the Antigravity IDE. The installer does not install an agent. It checks Git, Python, Node.js, FFmpeg, and the Python packages, offers optional Blender for detailed 3D models, then adds the scene-flow plugin to each agent it finds, and asks before installing anything. When it finishes, open a new terminal and start your agent.

## 2. Preparing Content

### Script

Write your script in plain text with **one sentence per line**, exactly as it will be spoken. If a prompt or command should appear in full on screen, place that prompt on its own single line.

You can also paste a script written elsewhere, such as by ChatGPT, in any shape: a scene table, prose with labels like `Hook:`, or paragraphs. Claude keeps your original as `SCRIPT.source.md`, pulls out only the spoken words into `SCRIPT.md` one sentence per line, and tells you what it changed. It keeps your words and only spells out numbers and symbols. Visual and sound notes in your original go to the storyboard.

### Voiceover

Select one of four audio sources:

1. **Self-recording (most natural)**: Record narration in a quiet room, saving as `.wav` or `.mp3`. Leave a short breath pause between sentences.
2. **Third-party TTS service**: Use your existing TTS service (ElevenLabs, OpenAI). Add the key yourself to `~/.config/scene-flow/.env`, the file every scene-flow script reads credentials and config from, and make it readable only by you. Scripts do not read environment variables. Never paste the key into the chat.
   ```bash
   mkdir -p ~/.config/scene-flow
   echo 'ELEVENLABS_API_KEY=<your key>' >> ~/.config/scene-flow/.env   # or VIBI_API_KEY=<your key>
   chmod 600 ~/.config/scene-flow/.env
   ```
   On Windows the file is `%USERPROFILE%\.config\scene-flow\.env`; add the line in a text editor.
   - **Vibi (`api.vibi.pro`)**: `tts.py` generates the whole voice through Vibi's ElevenLabs voices. Vibi charges credits per character of the script.
     ```bash
     python scripts/tts.py --provider vibi --voice <ElevenLabs voice id> --lang vi
     ```
     Without `--voice`, the voice is Quang Toan (`ZsjEJaLQy3sgvwxicmDx`). `--model` sets the model, default `eleven_v3`. All sentences are queued at once, so the voice takes about as long as the slowest sentence.
   - **ElevenLabs API**: `tts.py` calls ElevenLabs directly with your own key. ElevenLabs charges credits per character of the script.
     ```bash
     python scripts/tts.py --provider elevenlabs --list
     python scripts/tts.py --provider elevenlabs --voice <voice id> --lang vi
     ```
     `--list` shows the voices in your ElevenLabs account. Add a Voice Library voice to your account before you use its id. `--voice` and `--model` have the same defaults as Vibi.
3. **VieNeu-TTS on Google Colab (free GPU voice generation and ASR)**:
   - **Start the server (automatic):**
     1. Install the `colab` CLI and sign in to your Google account once.
     2. Ask Claude to start the Colab server, or run:
        ```bash
        python skills/scene-flow/scripts/colab-session.py up
        ```
        This opens a T4 GPU session, installs the packages, starts `colab/server.py`, and waits until the server answers. The URL and token are saved to `~/.config/scene-flow/colab.json`, readable only by you, and are never printed. `tts.py` and `asr.py` read this file.
     3. When the voice and ASR are done, stop the session so it stops using compute units:
        ```bash
        python skills/scene-flow/scripts/colab-session.py down
        ```
        `colab-session.py status` shows whether the server is reachable.
   - **Start the server by hand (without the `colab` CLI):**
     1. Open Google Colab and select **Edit > Notebook settings**. Choose **T4 GPU**, check **"Omit code cell output when saving this notebook"**, and click **Save**.
     2. Connect the Colab runtime and run the installation cell:
        ```python
        !pip install -q vieneu openai-whisper fastapi uvicorn
        ```
     3. Upload `skills/scene-flow/colab/server.py` into `/content` using the Colab **Files** panel on the left.
     4. Run the server cell:
        ```python
        !python server.py
        ```
        *Note: Colab resets temporary files when a session ends. Repeat steps 2 through 4 for each new session.*
   - **Set URL and token (manual start only):**
     Copy the `COLAB_URL=` and `COLAB_TOKEN=` lines printed by Colab into `~/.config/scene-flow/.env` (on Windows `%USERPROFILE%\.config\scene-flow\.env`). They change every session, so replace them each time and delete them when the session ends; never commit them. Values in this file take precedence over the session file. Environment variables are not read:
     ```
     COLAB_URL=<the URL printed by Colab>
     COLAB_TOKEN=<the token printed by Colab>
     ```
   - **Voice generation commands (`scripts/tts.py`):**
     - `python scripts/tts.py --list` (list preset voices)
     - `python scripts/tts.py` (generate with default voice `Hải Đăng`)
     - `python scripts/tts.py --voice "<name>"` (select voice by name or ID)
     - `python scripts/tts.py --ref "<clip.wav>"` (clone voice from a reference audio clip)
4. **VieNeu-TTS and whisper.cpp on your own GPU (no Colab)**:
   - Check the machine once:
     ```bash
     python skills/scene-flow/scripts/gpu-check.py
     ```
     It looks for an NVIDIA GPU or Apple Silicon. On `recommendation: local`, it prints the install steps that are still missing: `vieneu` for the voice, and whisper.cpp for ASR. With an NVIDIA GPU, whisper.cpp must be built with CUDA and the line `HYPERFRAMES_WHISPER_PATH=<path of its whisper-cli>` added to `~/.config/scene-flow/.env`; otherwise `hyperframes transcribe` builds a copy that runs on the CPU only.
   - Generate the voice and run ASR on this machine. The options are the same as on Colab:
     ```bash
     python scripts/tts.py --provider local --voice "<name>"
     python scripts/asr.py small --local
     ```
   - The first run downloads the models. On `recommendation: colab`, use option 3.

### Optional Assets

- Screen recordings of software demonstrations or workflows.
- Video clips to insert at specific sentences.
- URLs of public web pages to capture.
- Brand logo image and slogan for the end card.
- Mascot video (optional, if you have one; no mascot ships with the skill): your own transparent `.webm` clip for the opening hook.
- Free stock photo keys for Pexels, Pixabay, and Unsplash. Each key is free and optional. Request them at https://www.pexels.com/api/, https://pixabay.com/api/docs/, and https://unsplash.com/documentation, then add `PEXELS_API_KEY=`, `PIXABAY_API_KEY=`, and `UNSPLASH_ACCESS_KEY=` lines to `~/.config/scene-flow/.env`. Claude searches Pexels and Pixabay first and uses Unsplash only when they have no fit. The licence and credit of each photo go to the project's `assets/SOURCES.md`.
- Extra sound effects from Openverse. No account or key is needed. Claude uses only CC0 or CC BY sounds and places one only after you approve it. CC BY sounds need a credit line in the post caption.

## 3. Creating a Video Project

Open Claude Code in the directory where you want to store your video projects, then send a prompt with your requirements:

```text
Tạo video tiktok về <chủ đề>. Đây là file âm thanh nói: "recordings/voice.wav"
1. Phải có logo của các công cụ xuất hiện trong video.
2. Hạn chế chữ, dùng video / hình ảnh để giải thích.
3. Đoạn đầu dùng video này: "clips/intro.mp4"
Kịch bản:
<dán kịch bản, mỗi câu một dòng>
```
*(English gloss: Create a TikTok video about topic. Voice file: "recordings/voice.wav". 1. Include product logos. 2. Use visuals/recordings instead of text. 3. Use intro.mp4 for the opening. Script: one sentence per line.)*

There is no default theme. Before creating each project, Claude asks which theme to use and suggests the previous project's theme. To answer up front, include `--theme neon3d`, `--theme toon3d`, `--theme macro3d`, `--theme papercraft`, `--theme cleanui`, `--theme stickman`, `--theme promptcanvas`, `--theme launch`, or `--theme chatflow` in your prompt.

Claude also asks for the format: 9:16 for TikTok, Reels, and YouTube Shorts, or 16:9 for a regular YouTube video of 5 to 15 minutes or longer. 16:9 works with every theme. A 16:9 video gets plain subtitles at the bottom instead of word-by-word captions. Each project keeps one format.

The neon3d theme shows short neon 3D scenes with one idea each. Each scene starts on a spoken word you choose and moves to the next with a cut, a camera dive, or a short flash. The project has a `vignettes.json` file and one code file per scene in `vignettes/`. The starter project explains AI reward hacking. See [the neon3d theme guide](skills/scene-flow/references/themes/neon3d.md).

The toon3d theme shows one cartoon 3D world with ink outlines on a light background. The camera flies between setups in that world, changes the time of day, or cuts. Callout labels point at objects, and the caption keywords turn red. The project has a `vignettes.json` file and one code file per scene in `vignettes/`. The starter project explains how a fridge moves heat. See [the toon3d theme guide](skills/scene-flow/references/themes/toon3d.md).

The macro3d theme looks like a studio product film about hardware: polished chrome, dark glass, and glowing accents on an empty blue-grey set. The camera pushes into surfaces, passes into macro close-ups, and pulls back out. Title cards wipe in with a glowing edge, and a magnifier pops out of an object to type a tiny number. Captions are short white cards on a dark box. The theme ships its own music bed and a deep boom. The project has a `vignettes.json` file and one code file per scene in `vignettes/`. The starter project explains how a disk drive stores a photo. See [the macro3d theme guide](skills/scene-flow/references/themes/macro3d.md).

The papercraft theme shows a paper-craft diorama in 3D. Cut-paper trees, mountains, clouds, and a sun stand up on hinges over a printed paper valley, and a tilt-shift lens makes the valley look like a small model. Scenes change with a camera glide, a fold where the pieces fall flat and new ones stand up, or a cut. Captions sit on a cream paper strip. The theme ships its own paper flap, slap, and rustle sounds and no music. The project has a `vignettes.json` file and one code file per scene in `vignettes/`. The starter project explains the water cycle. See [the papercraft theme guide](skills/scene-flow/references/themes/papercraft.md).

The cleanui theme shows a light 2D stage for AI tools and apps. Rounded cards and icon tiles appear one by one, captions sit in the top band and light up word by word, and an original teal mascot appears in each chapter. The project has a `cues.json` file that sets the timing of each beat. See [the cleanui theme guide](skills/scene-flow/references/themes/cleanui.md).

The stickman theme shows hand-drawn stick figures, a dog, and everyday objects on a plain page. Claude draws them in code, so there are no image files to supply. Like cleanui, the project has a `cues.json` file that sets the timing of each scene and beat. See [the stickman theme guide](skills/scene-flow/references/themes/stickman.md).

The promptcanvas theme shows one white canvas. Each request is typed into a prompt box, the result stands up behind it as a card, and a virtual camera flies along a teal line from one request to the next. It ends with an overview of every card and the brand mark. The project has a `cues.json` file that lists the camera shots and the timing of each beat. See [the promptcanvas theme guide](skills/scene-flow/references/themes/promptcanvas.md).

The launch theme is a bright product launch around one laptop screen. Short titles rise on a white background, a black island pill opens into a tool panel, each tool gets its own screen that then shrinks into a corner, a grid sums them up, and the video ends on the laptop with your brand above it. Captions are one light pill under the screen. The project has a `cues.json` file that lists the shots and the timing of each beat. See [the launch theme guide](skills/scene-flow/references/themes/launch.md).

The chatflow theme is a bright film about an AI assistant. Cards on a white background wire up to each other, a chat app types a question and streams the answer, check cards and a checklist tick through the work, a dashboard sums it up, and a short line in big words appears on a dark panel. The video ends on a dark card with your brand in a pill whose edge lights up. Captions are one line in a band above the picture; spoken words turn black. The project has a `cues.json` file that lists the shots and the timing of each beat. See [the chatflow theme guide](skills/scene-flow/references/themes/chatflow.md).

If you have not recorded audio yet, omit the audio file path. Claude offers the voice options above. To synthesize voice via Colab, state: `Dùng giọng AI từ Colab`.

If screen recordings contain private information (conversation names, emails, filesystem paths), Claude automatically blurs or cuts them, and tells you.

## 4. Preview and Feedback

When generation completes, Claude provides a preview link such as `http://localhost:3002/#project/<name>`. Open the link in your browser and press play.

To adjust the composition, describe what needs refinement:

| What you say | What Claude adjusts |
|---|---|
| "hình nhanh hơn voice" (visuals lead voice) | Shifts visual elements to align with spoken words |
| "lướt qua nhanh quá" (scene passes too quickly) | Extends display duration for that scene |
| "chữ nhỏ quá", "chưa đẹp" (text small or unappealing) | Applies larger font sizes per house guidelines |
| "đoạn đầu dùng video này..." (change intro video) | Swaps footage and recalculates timing |
| "cho mascot to lên ở góc dưới bên trái" | Repositions or scales the mascot graphic (if you have one; no mascot ships with the skill) |

### Keeping feedback for later videos

Claude saves your feedback so it does not repeat a mistake. Rules come from three files, and the more specific file wins:

| File | Holds | Who edits it |
|---|---|---|
| `references/style.md` in the plugin | Rules for every author, such as text size, real media, and fact checks | Only the plugin repository. A plugin update overwrites local edits |
| `AGENTS.md` in the folder that holds your projects | Your preferences for every video, such as voice register, mascot, and sound density | You and Claude |
| `CLAUDE.md` in the project folder | Feedback for this video only | You and Claude |

If you do not say where a piece of feedback belongs, Claude asks: "Áp dụng cho mọi video sau, hay chỉ video này?" *(Apply to every later video, or only this one?)*

To create your author file, ask Claude, or set it up yourself in the folder that holds your projects:

```bash
cp <plugin>/skills/scene-flow/author/AGENTS.template.md AGENTS.md
echo '@AGENTS.md' > CLAUDE.md
```

The template contains example preferences. Edit them to match your style and delete the ones that do not apply. Claude Code loads this `CLAUDE.md` in every project below the folder. Do not create the file in your home folder, because Claude Code would then load it in every session you start there.

If HyperFrames Studio reports "the preview did not reload" or continues displaying previous frames, reload the browser tab (F5) and wait 20 seconds.

### 3D characters and objects

A 3D look such as `neon3d` sets color, light, camera, and motion. It has no built-in characters or objects. When your script needs one, Claude builds an original model in that look and keeps it in the project's `vignettes/<name>/` folder. In a channel folder, Claude first looks in the channel's `library/<look>/` and reuses a saved model. After the video passes its checks, Claude asks whether to save each new model to the library. Nothing is saved without your answer. Each video keeps its own copy, so changing a library model later does not change videos you already made.

## 5. Exporting Video

When the preview looks right, enter **"render video"**. Claude renders a 1080x1920 MP4 file, or 1920x1080 for a 16:9 project, to the project's `renders/` directory.

## 6. Publishing with Postiz

This section is optional. The script uploads a finished render to your own Postiz instance and creates one post covering the channels listed in `postiz.json`. The default creates a draft. It publishes only when you pass `--schedule` or `--now`.

### Setup

1. **Connect the channels.** In your Postiz instance, connect the TikTok, Instagram, and YouTube accounts you want to post to.
2. **Create an API key.** In Postiz, go to **Settings → Developers → Public API** and create a key.
3. **Save the address and key.** `POSTIZ_URL` is the base address of your Postiz instance. Use `https`; plain `http` is accepted only for `localhost` and `127.0.0.1`. The address must not contain a username or password. The script adds the `/public/v1` paths itself.
   Add both to `~/.config/scene-flow/.env`, and make the file readable only by you. The script refuses the file otherwise. The commands below append, so existing lines stay.
   ```bash
   mkdir -p ~/.config/scene-flow
   cat >> ~/.config/scene-flow/.env <<'EOF'
   POSTIZ_URL=<your Postiz address>
   POSTIZ_API_KEY=<your API key>
   EOF
   chmod 600 ~/.config/scene-flow/.env
   ```
   On Windows the file is `%USERPROFILE%\.config\scene-flow\.env`; add the same two lines in a text editor.
   `POSTIZ_URL` and `POSTIZ_API_KEY` in environment variables are ignored. Never paste the key into the chat. The script never prints the key.
4. **Fill `postiz.json`** in the project root:

   | Field | What to enter |
   |---|---|
   | `caption` | Post text. The caption with hashtags is limited to 2,200 characters for TikTok and Instagram. The TikTok limit is unverified. |
   | `hashtags` | A list of tags. The leading `#` is optional. Instagram accepts at most 5 hashtags (a conservative value; unverified). |
   | `ai_generated` | `true` or `false`. The script refuses to run until it is set. It refuses `false` when `assets/SOURCES.md` lists an AI-generated picture. |
   | `youtube_title` | 2 to 100 characters. Checked only when YouTube is in `channels`. |
   | `channels` | A list of channel entries. Each entry is a Postiz integration ID, or a platform name (`tiktok`, `instagram`, or `youtube`) when exactly one connected channel matches it. |

### Check and post

5. **List the channels.** Run `python scripts/postiz.py channels`. Each line shows the integration ID, the identifier, the name, and `(disabled)` for a disabled channel. Disabled channels cannot be matched. If a platform name matches more than one channel, the script stops and lists the IDs. Put one ID in `postiz.json`.
6. **Dry run.** Run `python scripts/postiz.py renders/<file>.mp4 --dry-run`. The script runs the video and channel checks and prints the planned post. It does not check the receipt. It uploads nothing and creates no post.
7. **Create a draft (default).** Run `python scripts/postiz.py renders/<file>.mp4`. The script uploads the video to the Postiz server and creates a draft. Review and publish the draft in Postiz. The video stays on the Postiz server even for a draft.
8. **Schedule or publish now.** Use `--schedule "2030-01-01T10:00:00+07:00"` to publish at a set time. The time must include a timezone offset. Use `--now` to publish immediately. Use either option only when you have decided to publish automatically.
9. **Receipt and `--again`.** After every successful post, including a draft, the script writes `postiz-receipt.json` in the project root. The receipt stores the SHA-256 hash of the file, the post type, and the post IDs. The script then refuses another `--schedule` or `--now` of the same file. Pass `--again` to post it again. The guard does not block a file whose bytes have changed. A draft of an already posted file runs with a warning.

### Platform notes

- **TikTok.** The script requests public posting with direct posting. An unaudited TikTok app may be limited to private posts. Check the visibility in TikTok after posting.
- **Instagram.** The script warns when the video is longer than 60 seconds. This threshold is unverified. The script sends the Instagram post type `post`; whether a video appears as a Reel is unverified.
- **YouTube Shorts.** Shorts must be 180 seconds or shorter. The script warns above that length. Videos post as public.
- **AI label.** When `ai_generated` is `true`, the script sets the AI setting for TikTok. Set the AI label for Instagram and YouTube by hand in Postiz.
- **Drafts and uploads.** A draft still uploads the video to the Postiz server.

### If the outcome is unknown

If the script prints `Post outcome unknown, check Postiz before re-running`, the post may or may not exist. The script never retries a post. Open Postiz and check its posts before you run the script again. Running again first can create a duplicate.

### Existing projects

Projects created before this feature do not have the publisher. Copy `scripts/postiz.py` from the scene-flow skill's `scripts/` folder into your project's `scripts/` folder. Copy `postiz.json` from the skill's `template/` folder into the project root, then fill it in.

## 7. Troubleshooting

| Symptom | Resolution |
|---|---|
| `motion-doctrine not found` | The plugin is incomplete. Run the [updater](README.EN.md#update), or run `claude plugin update scene-flow@scene-flow`, then restart Claude Code. |
| `ffmpeg` / `node` / `python` not found | Run the [installer](README.EN.md#install) again, then open a new terminal. |
| ASR alignment match rate low (< 90%) | Ask Claude to run alignment using a larger Whisper model (`medium` or `large-v3`). |
