// The macro3d kit handed to every vignette's build(kit). API summary (times are seconds of local vignette time):
//
// Vignette module vignettes/<id>.js:
//   export async function build(kit) -> { scene, camera, update(t), hero?, portal?, blur?(t) }
//   - scene: a THREE.Scene, usually a shared world: const world = await kit.world("lab", k => buildLab(k));
//     kit.world(key, factory) runs factory(kit) once per page and returns the same { scene, update?(time) } to every
//     vignette that asks for key; update(time) of a world gets the film time. factory may return a Scene alone.
//     Vignettes on the same world fly into each other on a "push"; different worlds push in and dissolve.
//   - objects only this vignette shows go into kit.group (shown while the vignette is on screen or in a flight).
//   - camera: kit.camera({ pos, look, fov }); its pose after update(0) is the pose a same-world "push" flies to.
//   - update(t) sets everything from t only. hero: Object3D or list, used by the overlap check.
//   - portal: an Object3D the next vignette's "iris" opens from and its "zoom" flies into (default: frame centre).
//   - blur(t): optional depth-of-field blur in px for the shot itself, such as rackFocus.
// Model module vignettes/<model>/<model>.js: export function makeThing(kit, opts) -> { group, update(t, ...) };
//   build with the kit materials and call kit.shade(group) once so every mesh casts and takes shadows.
//
// Look: PALETTE, BACKGROUND, stage(kind = "studio" | "floor" | "macro" | "space", { shadow, floorSize, tiles, size }),
//   chrome(c), mirror(c), glass(c), plastic(c), metal(c), porcelain(c), glow(c, intensity), beamMaterial(c, opacity),
//   gradient(top, bottom, mid), shade(object), lightRig(), canvasTexture(w, h, draw).
// Camera (pose = { pos, look, fov, roll }): camera(pose), setPose(cam, pose), blendPose(a, b, x, arc),
//   move(cam, t, { from, to, start, dur, ease: "reveal" | "stop" | "soft" | "long" | "steady" | "inOut", arc }),
//   reveal (P07), pushStop (P09), pushSoft (P17), pullTilt (P12), longPull (P21), drift, turntable(object, t, opts) (P02),
//   frameDistance(width, height, { fov, fill }) -> the camera distance that frames a subject in either format.
// Motion: clamp01, lerp, ease(x, "in" | "out" | "inOut" | "linear"), flight(x, peak), steady(x, dur), overshoot,
//   progress(t, start, dur), frames(n), pop(t, start, dur), hash(n), rand(seed), viNumber(value, decimals).
// Effects: particleSheet (P04), dissolve(a, b, t, start) (P05), grow(object, t, { at, hold }) (P14), pathGrow (P15),
//   rimFlash(targets, t, at) (P16), locator(object) (P22), stack(make, times) (P26), rackFocus(t, at) (P25),
//   popIn(object, t, start), counter({ from, to, start, dur, steps, decimals }), pxToWorld(px, distance, fov).
// Overlays (drawn by the stage after update): title({ text, sub, anchor, dx, dy, x, y, at, hold, size }) (P08),
//   label({ text, anchor, dx, dy, at, hold }), magnifier({ anchor, at, hold, value, unit, lens, zoom, camera, scan })
//   (P18 to P20), screenOf(anchor, camera). Call overlays once in build, never inside update.
// Frame: W, H, the frame size in pixels, 1080 x 1920 or 1920 x 1080 in a 16x9 project; overlay x and y use it.
// Other: beat(name) -> seconds from the vignette start to a beat in vignettes.json; loadGlb, cloneGlb, clipPose, validateClip.
import * as THREE from "three";
import { LOOK, PALETTE, BACKGROUND, stage, chrome, mirror, glass, plastic, metal, porcelain, glow, beamMaterial, gradient, shade,
  lightRig, canvasTexture, studioRoom } from "./look.js";
import { clamp01, lerp, ease, flight, FLIGHT_PEAK, steady, overshoot, progress, frames, pop, hash, rand, viNumber } from "./motion.js";
import { makeCamera, setPose, blendPose, move, reveal, pushStop, pushSoft, pullTilt, longPull, drift, turntable, frameDistance } from "./camera.js";
import { particleSheet, dissolve, grow, pathGrow, rimFlash, locator, stack, popIn, counter, pxToWorld, haloMap } from "./fx.js";
import { createOverlay, screenOf, SAFE } from "./overlay.js";
import { seam, fadeOut, SEAM, FLASHES } from "./seams.js";
import { loadGlb, validateClip, cloneGlb, clipPose } from "./glb.js";
import { W, H } from "./frame.js";

// for the stage (template stage.part)
export { studioRoom, seam, fadeOut, SEAM, FLASHES, flight, FLIGHT_PEAK, ease, screenOf, PALETTE, BACKGROUND };

// P25 rack focus: blur in px that falls from px to 0 over 20 frames from at, for a shot that opens out of focus.
export const rackFocus = (t, at = 0, { px = SEAM.rackBlur, dur = SEAM.rack } = {}) => px * (1 - ease(progress(t, at, dur), "inOut"));

const WORLDS = new Map();

export function createKit({ id, beats = {}, layer }) {
  const overlay = createOverlay(layer);
  const group = new THREE.Group();
  group.name = "macro3d-vignette-" + id;
  const kit = {
    THREE, LOOK, PALETTE, BACKGROUND, id, layer, group, W, H, SAFE,
    stage, chrome, mirror, glass, plastic, metal, porcelain, glow, beamMaterial, gradient, shade, lightRig, canvasTexture,
    clamp01, lerp, ease, flight, steady, overshoot, progress, frames, pop, hash, rand, viNumber,
    camera: makeCamera, setPose, blendPose, move, reveal, pushStop, pushSoft, pullTilt, longPull, drift, turntable, frameDistance,
    particleSheet, dissolve, grow, pathGrow, rimFlash, locator, stack, rackFocus, popIn, counter, pxToWorld, haloMap,
    title: overlay.title, label: overlay.label, magnifier: overlay.magnifier, screenOf,
    loadGlb, validateClip, cloneGlb, clipPose,
    draw: overlay.draw,
    lens: overlay.lens,
    worldRef: null,
    // A world built once per page and shared by every vignette that names key.
    async world(key, factory) {
      if (!WORLDS.has(key)) {
        WORLDS.set(key, Promise.resolve(factory(kit)).then(made => {
          const world = made && made.isScene ? { scene: made } : made;
          if (!world || !world.scene || !world.scene.isScene) throw new Error("macro3d: world " + key + " must return a Scene or { scene }");
          world.key = key;
          return world;
        }));
      }
      kit.worldRef = await WORLDS.get(key);
      return kit.worldRef;
    },
    beat(name) {
      if (!(name in beats)) throw new Error("macro3d: vignette " + id + " has no beat " + JSON.stringify(name));
      return beats[name];
    },
  };
  return kit;
}
