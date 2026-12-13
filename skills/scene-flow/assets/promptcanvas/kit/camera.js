// The virtual camera over the canvas: a CSS 3D rig, as a pure function of time.
// #pc-cam holds the perspective; #pc-world is the floor, moved by one transform per frame. A pose is
// { x, y, z, s, tilt, rot, oy }: the world point the camera frames, its scale, the floor's rotateX and rotateZ in
// degrees, and a screen offset. Every number below is measured on the reference (research SPEC.md).
import { W, H } from "./frame.js";

export const FPS = 30;
export const OBLIQUE = 50;    // floor rotateX of a card shot: the camera looks 40 degrees down, foreshortening cos 50 = 0.64
export const VIEW_Y = 0.45;   // the framed point sits 45% down the frame: under the 9:16 caption band, above the 16:9 subtitles
export const PERSPECTIVE = 2 * Math.max(W, H);   // weak convergence: a long lens
export const DRIFT = 0.03;    // a card shot pushes in 3% per second once its move ends
export const PULL = 0.14;     // the overview pulls out 14% per second
export const SPIN = 2.4;      // and turns 2.4 degrees per second
export const COLLAPSE = 0.02; // the collapse shrinks the canvas to 2% of its size, into the caret
const BLUR_MAX = 36;          // px, the cap of the directional blur
const BLUR_GAIN = 0.25;       // px of blur per px of screen travel in one frame
const ZOOM_BLUR = 120;        // px of blur per unit of log scale change in one frame
const GLIDE = 2;              // s: the overview's pull and turn start at the measured rate and settle over about this long

export const clamp01 = (u) => Math.min(1, Math.max(0, u));
export const span = (t, t0, d) => (d > 0 ? clamp01((t - t0) / d) : t >= t0 ? 1 : 0);
export const ease = {
  linear: (u) => u,
  out2: (u) => 1 - (1 - u) ** 2,
  out3: (u) => 1 - (1 - u) ** 3,
  out4: (u) => 1 - (1 - u) ** 4,
  in3: (u) => u ** 3,
  inOut2: (u) => (u < 0.5 ? 2 * u * u : 1 - (-2 * u + 2) ** 2 / 2),
  inOut3: (u) => (u < 0.5 ? 4 * u ** 3 : 1 - (-2 * u + 2) ** 3 / 2),
};

// seam -> ease of the move. tilt runs 24 frames on out4, so it is 91% there at frame 11 and settles over the rest.
export const SEAM_EASE = {
  tilt: ease.out4, rise: ease.out3, push: ease.out3, zoom: ease.inOut2, whip: ease.inOut3,
  lift: ease.out3, travel: ease.inOut2, overview: ease.inOut2, collapse: ease.in3,
};
const ZOOM_THROUGH = 1.6;   // a zoom-through flies to 2.6x scale at mid-move
const TRAVEL_DIP = 0.3;     // a travel pulls out 30% at mid-move

const lerp = (a, b, u) => a + (b - a) * u;
const lerpPose = (a, b, u) => ({ x: lerp(a.x, b.x, u), y: lerp(a.y, b.y, u), z: lerp(a.z, b.z, u),
  s: a.s * (b.s / a.s) ** u, tilt: lerp(a.tilt, b.tilt, u), rot: lerp(a.rot, b.rot, u), oy: lerp(a.oy, b.oy, u) });

export function activeShot(shots, t) {
  let k = 0;
  while (k + 1 < shots.length && t >= shots[k + 1].t) k++;
  return k;
}

// The pose while shot k is on screen at time t: its move from the previous pose, then its hold with drift.
export function poseIn(shots, targets, k, t) {
  const shot = shots[k];
  const settle = shot.t + shot.dur;
  if (shot.kind === "mark") {
    const from = poseIn(shots, targets, k - 1, shot.t);
    const to = { ...from, s: from.s * COLLAPSE };
    return t >= settle ? to : lerpPose(from, to, SEAM_EASE.collapse(span(t, shot.t, shot.dur)));
  }
  if (k === 0 || shot.dur === 0 || t >= settle) {
    const p = { ...targets[k] };
    const held = Math.max(0, t - settle);
    if (shot.kind === "overview") {
      const glide = GLIDE * (1 - Math.exp(-held / GLIDE));   // a long hold does not keep spinning: at most PULL and SPIN x GLIDE
      p.s /= 1 + PULL * glide;
      p.rot += SPIN * glide;
    } else if (shot.kind !== "prompt") {
      p.s *= 1 + DRIFT * held;
    }
    return p;
  }
  const u = span(t, shot.t, shot.dur);
  const p = lerpPose(poseIn(shots, targets, k - 1, shot.t), targets[k], SEAM_EASE[shot.in](u));
  if (shot.in === "zoom") p.s *= 1 + ZOOM_THROUGH * Math.sin(Math.PI * u);
  if (shot.in === "travel") p.s *= 1 - TRAVEL_DIP * Math.sin(Math.PI * u);
  return p;
}

export const poseAt = (shots, targets, t) => poseIn(shots, targets, activeShot(shots, t), Math.max(0, t));

export function worldTransform(p) {
  return "translateY(" + p.oy + "px) rotateX(" + p.tilt + "deg) rotateZ(" + p.rot + "deg) scale3d(" + p.s + "," + p.s + "," + p.s
    + ") translate3d(" + -p.x + "px," + -p.y + "px," + -p.z + "px)";
}

// Motion blur from the camera's travel over the last frame: along x and y on screen, plus a zoom blur on both.
export function motionBlur(a, b) {
  const tilt = (b.tilt * Math.PI) / 180;
  const dx = (b.x - a.x) * b.s;
  const dy = (b.y - a.y) * b.s * Math.cos(tilt) + ((b.tilt - a.tilt) * Math.PI / 180) * H * 0.5 + (b.oy - a.oy);
  const dz = Math.abs(Math.log(b.s / a.s)) * ZOOM_BLUR;
  return [Math.min(BLUR_MAX, Math.abs(dx) * BLUR_GAIN + dz), Math.min(BLUR_MAX, Math.abs(dy) * BLUR_GAIN + dz)];
}

export const view = { cx: W / 2, cy: VIEW_Y * H };
