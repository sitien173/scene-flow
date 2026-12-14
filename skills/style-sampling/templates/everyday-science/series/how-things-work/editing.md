# Editing and scene construction

## Compose and check

Anchor every scene change and visual cue to the sentence and spoken word it illustrates. Use the aligned beats, never guessed seconds. Read the storyboard, project preferences, sample parts and kit before composing. Keep subjects and overlays inside the format safe area and clear of captions. Build with `bash scripts/make.sh`; inspect snapshots after scene starts, at beats, near scene ends and through transitions. Seek the same time in different orders and compare frames for determinism. Review against the recording using `skills/hyperframes/references/review.md` and `skills/scene-flow/references/verification.md`.

Each vignette exports `async function build(kit)` and returns `scene`, `camera`, `update(t)` and `hero`; local `t` is seconds from the vignette start. Build geometry and materials once, update only state from time, and use `kit.beat(name)` for moments. Reuse model factories and anchors with relative imports. Use seeded `kit.rand(seed)` for variation; no network or time-dependent state. Do not change the shared kit for one episode.

## `vignettes.json` structure

The root object has an optional `light` and one `vignettes` list. Vignettes play in list order.

| Field | Rule |
|---|---|
| `light` | Root field. The time of day at the start: `day`, `dusk`, or `night`. Default `day`. |
| `id` | Lowercase letters, digits, `-` or `_`. The module is `vignettes/<id>.js`. Ids are unique. |
| `anchor` | `{ "sentence": n, "word": "..." }`. The vignette starts when that word is spoken. The first vignette has no anchor and starts at 0. |
| `beats` | Optional object of name to anchor. Each beat must fall inside its own vignette. The module reads it with `kit.beat(name)`. |
| `in` | The transition into this vignette; see [Transitions](#transitions). The first vignette may only use `{ "kind": "move", "open": true }`. |
| `sfx` | Optional list of `{ "beat": "<beat name of this row>", "sound": "pop" \| "laser" \| "click" }`. See [Sound](sound.md#sound). |

The last vignette ends when the end card starts. The end card waits for the last spoken syllable in
`syl-times.json`, so it never covers the narration. [Contracts](frame.md#contracts) gives the exact rule.


## Shared worlds

Several vignettes can share one world. A world is a factory that builds the set once per page:

```js
const world = await kit.world("kitchen", kitchenWorld);
```

`kit.world(key, factory)` runs `factory(kit)` once and returns the same `{ scene, update?(time) }` to
every vignette that asks for `key`. A factory may also return a `THREE.Scene` alone. A world's
`update(time)` gets the film time. Put objects only one vignette shows into `kit.group`; the stage shows
that group only while its vignette is on screen or in a flight from or to it. Shared objects go into the
world. Export the world factory from one module and import it in the others, as the sample's `food.js`
imports `kitchenWorld` from `open.js`.


## Vignette modules

```js
// vignettes/<id>.js
export async function build(kit) {
  const world = await kit.world("kitchen", kitchenWorld);
  const camera = kit.camera({ pos: [0, 3, 9], look: [0, 1.5, 0], fov: 32 });
  return {
    scene: world.scene,
    camera,
    update(t) { /* set everything from t, the local vignette time in seconds */ },
    hero,          // Object3D or array; the stage's heroRects() reads it for overlap checks
  };
}
```

- The camera pose after `update(0)` is the start pose a `move` flies to.
- `update(t)` depends only on `t` and is safe under out-of-order seeks.
- Lighting comes from `vignettes.json`; the stage applies it every frame. Do not set the time of day in a module.
- `build.py` rejects `random`, `Date`, `performance`, `requestAnimationFrame`, `setAnimationLoop`,
  `setTimeout`, `setInterval`, `Clock`, `Timer`, `getDelta`, `GlitchPass`, `FilmPass`, `fetch`,
  `XMLHttpRequest`, `WebSocket`, and `http`, `https`, or `ws` URLs in vignettes, models, and
  `assets/toon3d/`, comments included. Use `kit.hash(n)` or `kit.rand(seed)` for variation.


## Motion grammar

The camera is the main actor. It flies between setups in one world, the light changes, and overlays pop in on
spoken words. Every flight starts and ends at rest, so nothing jumps except a hard cut. The stage, the kit, and
`build.py` hold every duration and easing. Pick the kind or function and keep its default length unless a short
vignette needs less.

### Transitions

Each `in` is an object with a `kind`. The stage in `stage.part` plays it from the `vignettes.json` row.

| `in` | Character | Use it when |
|---|---|---|
| `{ "kind": "move" }` in one world | The camera flies from the outgoing vignette's pose at the seam to the incoming vignette's start pose. Speed rises smoothly and peaks a little before the middle. | The next point is about the same place or object. This is the default grammar. |
| `move` with `"ease": "stop"` | The speed peaks late, so the camera decelerates hard onto the new pose. | The flight lands on a subject that needs weight. |
| `move` between worlds | The camera dives into the outgoing world, a near surface sweeps across the lens and covers the frame for a moment, and the camera backs out into the new world. | The story moves to another place. |
| `move` with `occlude` | In one world, the same pass-through surface covers the frame at mid-flight. `true` uses `palette.wall`, or give a `#RRGGBB` colour. Between worlds it only sets the colour. | The flight would pass through a wall, or a step inside one place needs a clear break. |
| `move` with `light` | The time of day changes along the flight. | A change of place and of time in one beat. |
| `{ "kind": "move", "open": true }` | A crane from high above down onto the first pose, with a long slowdown. | Always, on the first vignette, and only there. |
| `{ "kind": "light" }` | A time-of-day change, eased in and out, with no camera move. It needs `to`, `dim`, or both. | The narration names a change of time, or `dim` darkens the scene for a mood. |
| `{ "kind": "cut" }` | A hard cut on the anchor word, with a swoosh. | A sharp turn in the narration where the voice pauses. |

- The pass-through surface is a lit wall slab with a white-framed paper window and an inked edge. It slides
  across the lens under the scene's light; `passSurface()` in `setting.js` builds it.
- The light state carries over: each vignette ramps from the state before its transition to the state after it.
- Moves and light changes play inside the 3D scene and need no silence. A cut needs a quiet gap in the voice.
- Unknown fields, kinds, eases, light names, or out-of-range values stop the build with an
  `invalid transition` error that names the vignette. [Contracts](frame.md#contracts) lists the allowed values.

### Camera moves inside a vignette

A pose is `{ pos, look, fov }`. Every function sets the camera from the time passed in, so call it in `update(t)`.

- `kit.fly` flies between two poses with the same speed profile as a `move`. Its `ease` is `inOut`, `stop`,
  `open`, or `drift`, and `arc` lifts the path at mid-flight. Use it for a second setup inside one vignette.
- `kit.drift` is a slow in-shot dolly, crane, truck, or pull-back. Use it to keep a held shot alive.
- `kit.crane` rises or falls by `height` while it looks at `look`.
- `kit.push` pushes in along the line of sight, or pulls back with a negative `amount`.
- `kit.orbit` turns steadily round a centre. Use it to show an object from several sides.
- `kit.setPose` and `kit.blendPose` build custom paths.

### Entry and exit patterns

Time each entry to the beat of the word it shows, with `at: kit.beat(name)`.

- **Callout.** `kit.callout` pops the pill in from a smaller scale with a slight overshoot and a fade. The leader
  line then draws toward the anchor and the dot lands last. The pill holds, then fades out without scaling. A
  later pill ends the one before.
- **Card.** `kit.card` slides in from the top left with a soft ease-out and no overshoot, drifts slowly upward
  while it holds, and exits by shrinking into its anchor.
- **Big text.** `kit.bigText` pops in with an overshoot and cuts out.
- **Label.** `kit.label` cuts in and out with no pop.
- **Mark.** `kit.mark` shrinks an X onto its anchor, or draws the check stroke.
- **Sweep.** `kit.sweep` crosses the frame with a diagonal yellow ray from top left to bottom right. Use it
  rarely, for a reveal.
- **3D pop.** `kit.popIn` scales an object up from nothing with a small overshoot. `kit.popSeq` pops a cluster in
  one after another.
- **Flow.** `kit.beads` runs white energy beads with a soft halo along a path, such as gas in a pipe.
- **Count.** `kit.counter` steps a number from `from` to `to` in the Vietnamese format. Pass it as a card
  `body` or as label `text`.
- **Captions.** Each caption line cuts in and out with no fade. Each word is a grey ghost until it is spoken,
  then turns `caption.lit` and stays lit until the line is replaced. Keywords turn `caption.key`.


## Kit

Every vignette's `build(kit)` gets the kit. Times are seconds of local vignette time. `kit.frames(n)`
converts frames to seconds. [Contracts](frame.md#contracts) lists the defaults of the functions an agent tunes most.

| Group | Members |
|---|---|
| World | `world(key, factory)`, `group`, `beat(name)`, `W`, `H` |
| Look | `PALETTE`, `PRESETS`, `toon(color, { map, emissive })`, `ink(object, { width, color, shadows })`, `windowMaterial(day, lit?)`, `paperTexture(repeat)`, `stage({ ground, size, shadow, color, repeat, direction, surroundings, yard, clear, seed })`, `surroundings({ yard, clear, seed })`, `SETTING`, `lightRig()`, `canvasTexture(w, h, draw)` |
| Camera | `camera({ pos, look, fov })`, `setPose(cam, pose)`, `blendPose(a, b, x, arc)`, `fly(cam, t, { from, to, start, dur, ease, arc })`, `drift(cam, t, { from, to, start, dur })`, `crane(cam, t, { pos, look, height, start, dur })`, `push(cam, t, { pos, look, amount, start, dur })`, `orbit(cam, t, { center, radius, height, angle, speed })` |
| Motion | `clamp01`, `lerp`, `ease(x, "in" \| "out" \| "inOut" \| "linear")`, `flight(x, peak)`, `overshoot(x, { over, at })`, `progress(t, start, dur)`, `frames(n)`, `pop(t, start, dur)`, `hash(n)`, `rand(seed)`, `viNumber(value, decimals)` |
| Effects | `beads(points, { distance, fov, color, glow, start, end, closed, speed, spacing, reverse, onTop })` returns `{ group, update(t) }`; `popIn(object, t, start, { dur })`; `popSeq(objects, t, start, { span, dur })`; `counter({ from, to, start, dur, steps, decimals, prefix, suffix })` returns `value(t)`; `pxToWorld(px, distance, fov)`; `timeOfDay(from, to, x, { fromDim, toDim })` |
| Overlays | `callout`, `card`, `bigText`, `label`, `mark`, `sweep`, `screenOf(anchor, camera)`; see [Markup catalogue](editing.md#markup-catalogue) |
| GLB | `loadGlb`, `cloneGlb`, `clipPose`, `validateClip` |


## Markup catalogue

Overlays are 2D HTML in the vignette's layer. Declare them in `build` or `update` with a start time
`at` and a `hold` in seconds; the stage draws them after `update`. An `anchor` is an `Object3D` or
`[x, y, z]`, tracked on screen every frame. The kit sets callout, card title, big text, and label text in capitals.

| Call | Use |
|---|---|
| `callout({ text, anchor, at, hold, gap, place, dx })` | Names an object: a pill with a leader line and a dot on the anchor. The pill sits `gap` above the anchor, moved sideways by `dx`, or at `place`, and stays inside the pill zone. |
| `card({ title, body, at, hold, anchor, x, y, width })` | A titled panel for a short fact. `body` may be a function of local time, such as a `counter`. On exit the card shrinks into `anchor`, or into its top left corner without one. |
| `bigText({ text, at, hold, x, y, size })` | The one word or number the sentence lands on. `text` may be a function of local time. |
| `label({ text, at, hold, x, y, size, color })` | Plain text for numbers and short words. `color` overrides `--ink`. |
| `mark({ kind: "x" \| "check", anchor, at, hold, size })` | An X or a check on an anchor. |
| `sweep({ at, dur })` | A diagonal sun sweep across the frame. |

Keep text at or above the style.md §3 floors. The kit defaults meet them; [Contracts](frame.md#contracts) lists them.

