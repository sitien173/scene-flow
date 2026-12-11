# Video project made with the `scene-flow` skill

Read the skill first: `SKILL.md` is the pipeline, `references/style.md` holds shared rules, and
`references/themes/<theme>.md` is the guide for the theme recorded in `meta.json`. The author's own
preferences live in `../AGENTS.md`. The notes for a Remotion project follow.

## Feedback for this video

Rules here apply to this video only and override the author's style file and the skill. Add one
entry per piece of feedback: the rule, then the reason in one line. Feedback for every future
video goes to `../AGENTS.md` instead.

# Remotion Project

## Skills: use them first

Before you write or change a scene, load the Remotion skills in `.agents/skills/`. `new-project.py`
installs them with `npx remotion skills add`. If the folder is empty, run that command in the project
folder and restart the agent session so the skills load.

## Commands

```bash
bash scripts/make.sh                          # build.py, karaoke.py, add-sfx.py, lint.py; writes src/manifest.json
npm run check                                 # scripts/check.mjs: safe zones, overflow, overlap, size, contrast, seams
node scripts/snapshot.mjs --at 0.6,4.5 -o snapshots/v1    # stills in seconds
node scripts/snapshot.mjs --at <end-card-seconds> --zoom "#ec-brand" -o snapshots/zoom   # ec start in src/manifest.json + 0.5; --at and -o are required
npx remotion studio                           # preview; start it as a background task
npx remotion render main renders/<name>.mp4   # render only when the author asks
```

Preview one scene at a time when a 3D video is long. neon3d and toon3d use the WebGL backend in
`remotion.config.ts` (`swangle` by default). Set `SF_GL=vulkan` for a local GPU, or pass `--gl=<backend>`.

## Project structure

- `src/manifest.json`: the timing data. The Python scripts write it. Never edit it by hand.
- `src/Root.tsx`, `src/Video.tsx`: one composition `main`, one `<Sequence>` per scene.
- `src/scenes/<id>.tsx`: one component per scene. Register it in `src/scenes/index.ts`.
- `src/vignettes/<id>.tsx`: neon3d and toon3d only. Register it in `src/vignettes/index.ts`.
  `build.py` needs one for each row of `vignettes.json`. The vignette before a `fly` row must export `PORTAL_COLOR`.
- `src/theme/`: the theme. Change a color in `look.json`, not here.
- `assets/`: voice, sound, fonts, logos, media. Remotion reads it through `staticFile()`.
- `cues.json` or `vignettes.json`, `SCRIPT.md`, `meta.json`, `look.json`: the inputs of `build.py`.

## Check after every change

After you edit a scene or a vignette, run `bash scripts/make.sh`, then `npm run check`. Fix all
errors before you present the result. Review warnings before a render. `npm run check` finds
structural faults only, so also snapshot 0.2 to 0.4 s after every cut.

## Key rules

1. A frame depends only on time. Do not use `Date.now()`, `Math.random()`, or a network fetch.
2. In a DOM scene, get each time from `useCue(name)`. It returns seconds from the start of the scene and needs
   the `SceneProvider` that `Video.tsx` gives each scene. Do not type a time.
3. In a 3D vignette (neon3d and toon3d), `useCue` throws because no `SceneProvider` wraps it. Call
   `useVignetteClock()` from `src/theme/kit/frame.ts`. It returns `t`, the seconds since the vignette start, and
   `beat(name)`, the seconds to a beat in `vignettes.json`. neon3d also returns `cue(name)` for a cue in the manifest.
4. Call hooks a fixed number of times. For a list of cues, call `useCues([...])` once. Never call
   `useCue` inside a condition or a `.map()`.
5. In a DOM scene, animate elements with the helpers in `src/theme/kit/motion.ts` inside `useGsapTimeline()`.
   A tween callback or a target that is not an element is rejected. A 3D vignette does not use GSAP:
   compute each pose from `t` on every frame, so the frame depends only on time.
6. Load media through Remotion: `staticFile()` for files in `assets/`, and `delayRender()` for any
   load that is not a Remotion component. A failed load must stop the render with the file name.
7. Use `var(--<role>)` colors from `look.json`. Do not write a raw hex color in a scene.
8. Keep text at 40 px or more, and set `line-height` to 1.3 or more for Vietnamese.
