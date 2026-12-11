---
description: Render the final MP4 with Remotion.
argument-hint: [output name]
disable-model-invocation: true
---

Render the project in the working directory to `renders/$ARGUMENTS.mp4`. When no name is given, use the `name` in `meta.json`.

1. Read the theme from `meta.json`.
2. Run:
   ```bash
   npx remotion render main renders/<name>.mp4
   ```
   `remotion.config.ts` sets the WebGL backend `swangle`, a CPU backend. For a local GPU, set `SF_GL=vulkan` or add `--gl=<backend>`.
3. If a backend fails, the render stops. Retry with `--gl=swangle`. If no Chrome is found, run `npx remotion browser ensure` in the project.
4. Report the file path and duration. Do not publish.
