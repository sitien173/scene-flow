# Traps

Every entry here cost real time. The ones marked **(check stays green)** are the
dangerous kind: `npm run check` passes and the video is wrong.

## Things that make the picture wrong

- **A frame must depend only on time** (check stays green). `Date.now()`, `Math.random()`, `performance.now()`,
  `requestAnimationFrame` and a network fetch make two renders of one frame differ. `lint.py` rejects the
  APIs it can find. Use the kit's `rand(seed)` for variation.
- **`useCue(name)` returns seconds from the scene start**, not from the video start. A scene reads its own
  cues. Reading a cue name that the manifest does not hold throws an error that names the cue and the scene.
- **Call hooks a fixed number of times.** Never call `useCue` inside a condition or a `.map()`. For a list of
  cues, call `useCues([...])` once.
- **Never edit `src/manifest.json` by hand** (check stays green). `build.py`, `karaoke.py` and `add-sfx.py`
  write it, and a rebuild overwrites a hand edit. Change `cues.json`, `look.json`, `vignettes.json`, or the
  settings at the top of the script, then run `bash scripts/make.sh`.
- **`useGsapTimeline()` rejects callbacks and targets that are not elements.** Animate elements only, through
  the helpers in `kit/motion.ts`. GSAP positions stay in seconds. `lint.py` rejects a tween callback in a scene.
- **Be Vietnam Pro needs `line-height` 1.3 or more.** A smaller value stacks tone marks into the line above
  and `check.mjs` reports an overflow.
- **Put a hidden element behind its entry tween, not behind a scene opacity.** A scene wrapper at opacity 0
  hides the whole scene, and nothing turns it back on (check stays green).
- **An opaque element after a background video hides it.** DOM order is z-order: an object added later
  covers what flies into it. Give the travelling element a higher `z-index`, then snapshot the landing.
- **Absolutely positioned children need a positioned container.**
- **`transform-origin` set only on the end state of a tween** makes the start state render with the default
  `50% 50%`. A zoom meant to sit on a corner then shows the middle first. Set it before the tween.
- **A CSS length needs a unit** (check stays green). `style={{top: 1920}}` in React is pixels, but a string
  `"1920"` is ignored. Pass a number or a string with a unit.
- **`transform-origin: 0 0` plus a scale pushes content off the right edge.**
- **A scene must open on something even when its first word comes late.** A scene that waits for its first
  cue opens on an empty background. Fire the opening element on the cut, and let only the title wait for its word.
- **Never load a font, image, video or 3D model outside Remotion's loaders.** Static files come from
  `assets/` through `staticFile()`. A loader that is not behind `delayRender()` lets a frame render before the
  file is ready, so two renders can differ.

## 3D builds and rendering

- **Run `bash scripts/make.sh` from the project root.** Running `python scripts/build.py` alone writes the
  manifest without captions or sound.
- **neon3d and toon3d draw with WebGL.** The default backend is `swangle`, which needs no GPU and no display.
  Set `SF_GL=vulkan` for a local GPU, or pass `--gl=<backend>` to `npx remotion render`. Pixels can differ between
  backends, so compare frames only within one backend.
- **A 3D vignette seeks to any frame.** A canvas can hold state that a seek leaves behind: the frame from
  the last draw shows through, or a loop reads the previous time. `tests/render-smoke.sh` is a regression test
  for the shipped template: from a scene-flow source checkout, it draws frame A, B, C, B, A in one session on its
  own sample project and compares each repeat with its first capture. It does not test the vignettes of your
  project. No project script repeats seeks in one session: `check.mjs` sorts its frames, and `snapshot.mjs` renders
  each still in a new process. To repeat seeks in your project, run `npx remotion studio`, scrub across a transition
  and back, and check that a frame looks the same each time you reach it.
- **Load a 3D model through `useGlb`, and a failed load stops the render with the file name.** Do not catch the
  error.
- **A toon3d or neon3d surface that must hide the scene needs a transparent pass.** A material that is not
  transparent draws in the opaque pass, before transparent beads and halos, so a `renderOrder` has no effect
  between them. A bright speck then shows through the surface.
- **Caption chips carry the contrast.** `check.mjs` measures flat DOM backgrounds only. Over a 3D canvas, give
  each caption word its own chip so the text keeps 4.5:1 over any scene.
- **Studio is slow with a long 3D video.** Preview one scene at a time.
- **Colab T4 is a fallback, not a speed-up.** The Colab GL backend is proposed as `swangle` and is not tested.

## Long films

- **Premix the effects.** Every `<Audio>` element decodes on its own, so about 100 effect elements on a long
  film is too many. `add-sfx.py` with `PREMIX = True` mixes them (numpy, about 3 s) into one `sfx-mix.mp3` at the
  same times and gains and writes a single manifest `audio` row. ffmpeg `amix` over about 100 delayed inputs is
  far too slow. Do not use it.
- **Keep an image small.** A 945 KB PNG cutout was 121 KB as WebP with alpha. Convert before you place it in `assets/`.
- The first open of Studio takes time while it bundles. Wait for the duration to appear.

## Generators that must stay idempotent

`build.py`, `karaoke.py` and `add-sfx.py` rewrite their own manifest keys. Prove it: run `bash scripts/make.sh`
twice and confirm that `src/manifest.json` does not change.

- **`karaoke.py` writes the `captions` key only, and `add-sfx.py` writes the `audio` key only.** Neither runs before
  `build.py`; each stops and says that the manifest is missing.
- **A manifest `version` that differs from the theme code stops the build.** Run `bash scripts/make.sh` again.

## Shell and escaping

- **`\b` in a regex becomes a literal backspace (0x08)** when Python passes through a
  Bash heredoc or `python -c`. Happened twice in one session. Symptom: a pattern that
  matches when tested alone fails inside the script; `cat -A` shows `^H`. Write
  regex-heavy scripts with the **Write tool**. Emergency fix: `sed -i 's/\x08//g' f`.
- **`python3` does not exist on this Windows machine** — it opens the Store stub. Use
  `python`.
- **Nested quotes in a Python tuple** — `("s4", ""Sửa lại" rất tốn", …)` is a syntax
  error. Use `‘ ’` inside, or escape.
- `%%` is only an escape inside a format string.
- grep ERE has no `\d`. `grep -o` cannot match a multi-line element.
- Windows drive-letter colons break ffmpeg's `movie=` filter.

## ffmpeg on this machine (9.0)

- **`-vsync` is gone** — use `-fps_mode passthrough`.
- **`-v error` silences filter output** — `volumedetect`, `psnr`, `loudnorm` all print
  at info level. Use `-hide_banner -nostats` instead, then grep the labelled line.
- `atempo` stretches pitch-preserved within 0.5–2.0 in one pass.
- **Two chained `tpad` filters drop the second pad.** `tpad=start_mode=clone:…,tpad=stop_mode=clone:…`
  produced a clip without its held tail (3.6 s instead of 5.5 s) and the window went blank
  once the clip ran out. Use one `tpad` with both options, and compare every clip's
  `ffprobe` duration with the length that the manifest gives the scene that shows it.
- **`boxblur` fails on 4:2:0 video when the radius exceeds a quarter of the box** — the
  chroma planes are half size, so a 26 px blur on an 84 px-tall box errors out (`-22`).
  Use `radius = min(26, min(w, h) // 4 - 1)`.
- **Retiming an author's recording onto the voice:** render each segment (source a→b over film
  A→B, or a held frame) with an exact frame count and join them —
  `scripts/make-media.py` `build()`. Bake privacy blurs into the
  pixels before cropping, per segment (a menu opening over a blurred sidebar needs a different
  box). One `filter_complex` with `split` + `trim` per segment buffers every later branch in
  memory — do not.

## Type

- **Neon3d uses Be Vietnam Pro 600, 700 and 800.**
- **Never use DM Mono on Vietnamese.** DM Mono has no Vietnamese subset.
- **`line-height` under 1.14 on Vietnamese** stacks tone marks into the line above.
  Prompt cards want 1.42.

## Contrast

- Text at 16:1 can still fail to read over busy footage — panel opacity and
  background chroma matter more than luminance.
- **Decode a contrast warning's selector path by counting `nth-of-type`.** A
  `4.35:1` warning looked like the source line and was the fake browser URL bar — the
  first guess was wrong because the path was not counted.

## Media

- **Loop seam:** compare loop-point PSNR with consecutive-frame PSNR. Directional
  footage (a grid flying forward) → **crossfade** the last second into the first
  (31.4 → 34.25 dB against a 36.9 baseline). Ping-pong only for non-directional
  footage — reversing forward motion is visible.
- **Pre-render the loop to full length** with `-stream_loop`; do not trust runtime
  looping.
- **`sfx-pop.mp3` opens on 0.18 s of silence** (the laser on 0.05 s). A pop cue at t is
  heard at t + 0.18 — fine for an icon easing in, late for a hard slam (a stamp, a ✗, a medal
  landing ON its word): lead those cues by ~0.16 s.
- **The browser pane's viewport is ~800px** — screenshots from it scale up blurry.
  Use `node scripts/cdp.mjs shot <url> <out.png> --w 1920`.
- The pane's `navigate` strips URL paths; `preview_start` with a full URL does not.

### Evidence crops from official pages (the text highlighter tool)

First built for the author's video on new Claude and ChatGPT models (a `make-evidence.py` of that
project); `scripts/cdp.mjs` now covers the capture.
- **Capture at a 430-px phone viewport, deviceScaleFactor 3.** The paragraph wraps to a
  width that lands near 1:1 in a 920-px card, so body text reads at ~45px. A desktop
  capture of the same paragraph shrinks to ~33px.
- **Use `ElementHandle.screenshot()`, not `page.screenshot({clip})`.** anthropic.com
  scrolls inside its own container: a clip computed from `getBoundingClientRect()` shot
  the wrong region, and a quote in an off-screen carousel slide came out blank. Hide
  `position:fixed/sticky` chrome first so the header never lands on a crop.
- **Measure the phrase boxes in the same pass** (`Range.getClientRects()` relative to the
  element) and draw the highlighter from them: a `mix-blend-mode:multiply` gold bar,
  `scaleX 0→1` from the left, one line box after another, fired on the spoken word.
- **Slice between line boxes, not at them** — a crop edge inside a line's box leaves
  descenders of the line above as a grey fringe. Clamp every slice to the capture: PIL
  fills a crop outside the image with black (it showed as a black rule beside a card).
- **Dim, never cut**, the words of a crop that are outside the quoted sentence: a veil in
  the page's own background colour (take the most frequent colour of that box).
- **openai.com/index/… answers automated browsers with a bot check.** Do not work around
  it. The same numbers are on developers.openai.com model pages (price cards, context
  window, tool list), which capture cleanly.

## Processes

- **Every `snapshot.mjs` and `check.mjs` run launches a headless Chrome**, which on Windows opens a black
  console window. The author asked why tabs kept opening. Batch the checks.
- **A timed-out `check` leaves an orphaned Chrome tree** — 6 processes held memory for
  25 minutes. Find orphans by parent PID, kill only those. This machine has ~1.8 GB
  free of 15.7; below the threshold renders drop to one worker.
- **Chrome not found.** The scripts read `CHROME_PATH` from `~/.config/scene-flow/.env`, then the Remotion
  browser cache. If neither exists, run `npx remotion browser ensure` in the project.

## Tooling

- **Capture a public page with `scripts/cdp.mjs shot <url> <out.png> --dpr 2`** (crisp 2x PNG, nothing else
  saved), and `cdp.mjs eval` to write a logo's inline `<svg>` straight from the DOM to disk. Downloads of a
  page's videos and fonts need the author's per-file permission.
  **Never retype an SVG path by hand** — a hand-copied PixVerse logo lost a `0` and every point after it shifted.
- **Google Search answers headless Chrome with a reCAPTCHA; app.pixverse.ai with a
  Cloudflare check.** Do not get around either: re-draw the search box (Google "G" + typed
  query + the official result's real title and URL) and set official numbers in type.
- **`yt-dlp` audio can 403 while the video downloads** (Runway's Gen-4.5 reel). The film
  mutes every clip, so the video-only file is enough; rename `*.f616.mp4`.
- **`carve.mjs` cannot run on Node 24** — memory `reference-carve-broken-node24`.
- **`asr.py --local` calls `whisper-cli`** from `WHISPER_CLI_PATH` in `~/.config/scene-flow/.env`, or from PATH.
  For an NVIDIA GPU, build whisper.cpp with `-DGGML_CUDA=1`; `scripts/gpu-check.py` prints the steps. Without a
  GPU, run `scripts/asr.py` on the Colab server.
- **Remotion packages are pinned to one exact version** in `package.json`. Change every pin together, and run
  `bash tests/check-versions.sh` from the plugin repository.
