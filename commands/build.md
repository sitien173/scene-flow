---
description: Build the project, run checks and snapshots, and hand over the preview URL.
argument-hint: [snapshot times, e.g. 0.6,4.5,9.9]
---

Build and verify the project in the working directory. Snapshot times: $ARGUMENTS

1. Load the `scene-flow` skill and read `references/verification.md`.
2. Run:
   ```bash
   bash scripts/make.sh
   npm run check
   ```
3. Take snapshots at the given times with `node scripts/snapshot.mjs --at <times> -o snapshots/v1`. With no times, snapshot 0.2 to 0.4 s after every cut in `SC` in `scripts/build.py`. Look at each image.
4. Check sync with `python scripts/audit-sync.py`, never against captions. It reads the cue times from `src/manifest.json`. It lists rows and flags no mismatch, so check each listed cue against the recording or the original ASR (`asr-words.json`), and report a nonzero exit code.
5. Run `npx remotion studio` as a background task and give the author the URL that it prints. Do not render.
