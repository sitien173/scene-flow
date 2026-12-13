// Camera poses and the measured camera moves (research SHOTS.md section 7). A pose is { pos: [x, y, z], look: [x, y, z], fov }.
// Every function sets the camera from the time passed in only.
import * as THREE from "three";
import { clamp01, lerp, flight, FLIGHT_PEAK, steady, progress, frames, ease } from "./motion.js";
import { W, H } from "./frame.js";

const DEFAULT_FOV = 35;   // estimated from the reference's macro and studio shots
const v = new THREE.Vector3();

// A camera for the frame, 1080 x 1920 or 1920 x 1080, set to pose.
export function makeCamera(pose = {}) {
  const camera = new THREE.PerspectiveCamera(pose.fov || DEFAULT_FOV, W / H, 0.05, 400);
  if (pose.pos) setPose(camera, pose);
  return camera;
}

export function setPose(camera, { pos, look = [0, 0, 0], fov, roll = 0 }) {
  camera.position.set(...pos);
  camera.up.set(0, 1, 0);
  camera.lookAt(v.set(...look));
  if (roll) camera.rotateZ(roll);
  if (fov && fov !== camera.fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
  camera.updateMatrixWorld();
}

// Distance at which a box of width x height (world units) fills `fill` of the frame in both directions, for the
// frame's aspect; vignettes use it so a shot frames the same subject in 9:16 and 16:9.
export function frameDistance(width, height = width, { fov = DEFAULT_FOV, fill = 0.8 } = {}) {
  const tv = Math.tan(fov * Math.PI / 360), th = tv * W / H;
  return Math.max(width / 2 / (fill * th), height / 2 / (fill * tv));
}

// Blend of two poses at x in 0..1, the look point blended too, with an optional lift of arc units at mid-flight.
export function blendPose(a, b, x, arc = 0) {
  const lift = arc * Math.sin(Math.PI * clamp01(x));
  return {
    pos: a.pos.map((p, i) => lerp(p, b.pos[i], x) + (i === 1 ? lift : 0)),
    look: (a.look || [0, 0, 0]).map((p, i) => lerp(p, (b.look || [0, 0, 0])[i], x)),
    fov: lerp(a.fov || DEFAULT_FOV, b.fov || DEFAULT_FOV, x),
    roll: lerp(a.roll || 0, b.roll || 0, x),
  };
}

// Move from pose `from` to pose `to` between start and start + dur seconds.
// ease: "reveal" (P07), "stop" (P09), "soft" (P17), "long" (P21), "steady" (P12), "inOut".
export function move(camera, t, { from, to, start = 0, dur = 0.8, ease: kind = "inOut", arc = 0 }) {
  const u = progress(t, start, dur);
  const x = kind === "steady" ? steady(u, dur) : flight(u, FLIGHT_PEAK[kind] ?? FLIGHT_PEAK.inOut);
  setPose(camera, blendPose(from, to, x, arc));
  return x;
}

// P07 reveal: pull back from a close pose to the wide one, decelerating, about 1.5 s.
export const reveal = (camera, t, o) => move(camera, t, { dur: 1.5, ease: "reveal", ...o });
// P09 push with a hard stop: accelerates for about 0.8 s and stops within 2 frames.
export const pushStop = (camera, t, o) => move(camera, t, { dur: 0.8, ease: "stop", ...o });
// P17 push with soft ends: 26 frames, peak speed at frame 11.
export const pushSoft = (camera, t, o) => move(camera, t, { dur: frames(26), ease: "soft", ...o });
// P12 pull back while tilting up, steady speed, about 1.1 s.
export const pullTilt = (camera, t, o) => move(camera, t, { dur: 1.1, ease: "steady", ...o });
// P21 long pull: fast out of the close pose, long slowdown, 46 frames.
export const longPull = (camera, t, o) => move(camera, t, { dur: frames(46), ease: "long", ...o });

// Slow drift between two poses across a whole shot, for holds that must not freeze.
export const drift = (camera, t, { from, to, start = 0, dur = 4 }) =>
  move(camera, t, { from, to, start, dur, ease: "steady" });

// P02 turntable: turn object about its vertical axis by degrees over dur seconds from start, eased in and out
// (the reference turns the hero disc 90 degrees in about 15 frames). base: the resting angle in degrees.
export function turntable(object, t, { start = 0, dur = frames(15), degrees = 90, base = 0 } = {}) {
  object.rotation.y = (base + degrees * ease(progress(t, start, dur), "inOut")) * Math.PI / 180;
}
