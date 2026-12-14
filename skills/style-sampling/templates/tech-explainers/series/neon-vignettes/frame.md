# Frame and visual identity

## Look

A dark violet night, neon light and selective bloom. One hero and a few props carry each idea. Use rounded primitive shapes and glowing tubes. `kit.stage()` supplies a gradient sky, fog, dark ground and a faint grid. Objects use light pools instead of shadows. `neon()` gives bodies a dark-to-bright gradient and hot rim; `glow()` lights eyes, tips, trails and particles. Use heavy Be Vietnam Pro text, short uppercase labels and captions with a dark outline.

`look.json` supplies roles: `primary` for the main hue, `secondary` for characters and beams, `accent` for labels and trails, `highlight` for rewards and exits, `good` and `bad` for outcomes, and `ink`, `muted` and `soft` for text. Background and caption colours are separate. `scripts/look.py` validates them; the kit reads `window.SF_LOOK`.

Use `kit.PALETTE` roles instead of raw colours in new models and vignettes. Change colours in `look.json`, not in the shared kit. Frame one hero in the open area and anchor it with `kit.halo()`. Keep the hero and short label clear of captions, watermarks and frame edges. Drift the camera throughout the scene; use `kit.dolly` for a push or drift and `kit.orbit` for a circular view.

For landscape, `kit.W` and `kit.H` follow the frame, and the camera keeps its vertical field of view. Adjust the pose if the hero appears too small. Plain bottom subtitles replace word-lit captions; keep subjects clear of them. Write overlay positions relative to the frame.

## Contracts

| Value | Meaning | Enforced by |
|---|---|---|
| 1080 x 1920 or 1920 x 1080 | Portrait or landscape frame | `scripts/build.py`, `kit/frame.js` |
| Transition duration 0.2 to 2.0 seconds | Allowed explicit duration | `scripts/build.py` |
| `in.kind`: `cut`, `fly`, `flash`; default `cut`; default duration 0.9 s for `fly`, 0.3 s otherwise | Transition grammar | `scripts/build.py` `resolve_vignettes` |
| A cut needs a quiet 20 ms window below -45 dBFS in the 0.4 s before its anchor | Cut placement | `scripts/build.py` `quiet_windows`, `check_vignettes` |
| Fly duration at most 60% of outgoing vignette | A fly needs time to reach its portal | `scripts/build.py` |
| At most 3 flashes within 1 second | Flash rate limit | `scripts/build.py` |
| 24 px frame margin | Keep hero and label rectangles clear of frame edges, captions, and watermarks | `tests/tech-explainers-check.mjs` |
