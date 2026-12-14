# Editing and scene construction

Each vignette is a separate idea, anchored to a spoken word. The first starts at the beginning. Build geometry once and make updates depend only on seek time. Never use network calls, wall time or unseeded randomness during rendering. Inspect snapshots and seek in different orders. Use `bash scripts/make.sh` for captions and the final page.

## Vignettes

`vignettes.json` contains a `vignettes` list in play order. Each row has a unique `id` of lowercase letters, digits, hyphens or underscores, beginning with a letter or digit, matching `vignettes/<id>.js`. Each row after the first has an `anchor` object with a positive `sentence` number and `word`; anchors must resolve in increasing order before the voice ends. The first has no anchor and starts at zero. Optional `beats` map names to the same kind of anchor, inside that vignette. `kit.beat(name)` returns its local time. `in` is an optional object with `kind` and `dur`; see [Contracts](frame.md#contracts). The last vignette ends after the last syllable.

## Transitions

`cut` changes on the anchor and requires silence before the cut. `fly` turns toward the outgoing vignette's `portal()` object, dives into its colour, then pulls back into the next scene. The portal's `userData.portalColor` or material colour sets the fill. `flash` makes a capped bright transition for a sharp change; use it sparingly. Duration, fly length and flash rate limits are in [Contracts](frame.md#contracts).

## Module and kit

Each module exports `build(kit)` and returns `scene` (usually `kit.stage()`), `camera` (usually `kit.camera()`), and `update(t)` for local time. Return `hero` for layout checks and `portal: () => object` if the next vignette flies from this one. Construct geometry once; each update must work after any prior seek.

Use `kit.neon`, `kit.glow` and `kit.halo` for the look. `kit.dolly` and `kit.orbit` move the camera; `kit.pop`, `kit.trail`, `kit.pixels`, `kit.ease`, and `kit.progress` animate objects. `kit.type(text, { start: kit.beat(name) })` creates a typed label; call its `update(t)` each frame. Seed variation with `kit.rand(seed)`. The kit source and sample modules document options.

The build scans vignette, model and neon kit JavaScript, including comments, for `random`, `Date`, `performance`, `requestAnimationFrame`, `setAnimationLoop`, `setTimeout`, `setInterval`, `Clock`, `Timer`, `getDelta`, `GlitchPass`, `FilmPass`, `fetch`, `XMLHttpRequest`, `WebSocket`, and network URLs. These are forbidden even in comments. Do not make network calls or let frames depend on wall time or previous updates.
