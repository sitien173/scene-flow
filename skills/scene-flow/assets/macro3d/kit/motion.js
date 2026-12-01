// Pure-of-time motion helpers: every value depends only on the time passed in, so any frame renders alone.
// Timings are measured on the reference at 30 fps (research SHOTS.md section 7, patterns P01 to P29).
export const FPS = 30;
export const clamp01 = x => Math.min(1, Math.max(0, Number.isFinite(x) ? x : 0));
export const lerp = (a, b, x) => a + (b - a) * x;
export const frames = n => n / FPS;
export const progress = (t, start, dur) => clamp01((t - start) / Math.max(dur, 1e-3));

// Classic cubic eases on 0..1.
export function ease(x, kind = "inOut") {
  x = clamp01(x);
  if (kind === "in") return x * x * x;
  if (kind === "out") return 1 - (1 - x) ** 3;
  if (kind === "linear") return x;
  return x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2;
}

// Camera flight ease: speed rises as sin^2 to its peak at `peak` (0..1) and falls as cos^2, zero speed at both ends.
export function flight(x, peak = 0.45) {
  x = clamp01(x);
  const p = Math.min(0.95, Math.max(0.05, peak));
  if (x <= p) return x - (p / Math.PI) * Math.sin(Math.PI * x / p);
  return p + (x - p) + ((1 - p) / Math.PI) * Math.sin(Math.PI * (x - p) / (1 - p));
}

// Speed-peak position of each measured camera move:
//   reveal  P07 pull-back that opens a wide shot, decelerating over about 1.5 s
//   stop    P09 push that accelerates for about 0.8 s and stops within 2 frames
//   soft    P17 push with soft ends, 11 frames up and 15 frames down
//   long    P21 long pull, 8 frames up and 38 frames down
//   inOut   a plain move between two poses
export const FLIGHT_PEAK = { reveal: 0.08, stop: 0.92, soft: 11 / 26, long: 8 / 46, inOut: 0.45 };

// P12 pull-back with tilt: constant speed, with 3-frame ramps at each end so the move has no jolt.
export function steady(x, dur = 1.1) {
  x = clamp01(x);
  const r = Math.min(0.3, frames(3) / Math.max(dur, 1e-3));
  const v = 1 / (1 - r);
  if (x < r) return v * x * x / (2 * r);
  if (x > 1 - r) return 1 - v * (1 - x) ** 2 / (2 * r);
  return v * (x - r / 2);
}

// Overshoot ease: rises to 1 + over at fraction `at`, then settles to 1.
export function overshoot(x, { over = 0.04, at = 0.65 } = {}) {
  x = clamp01(x);
  if (x <= at) return (1 + over) * ease(x / at, "out");
  return 1 + over * (1 - ease((x - at) / (1 - at), "inOut"));
}

// Scale of a pop-in from 0 with a small overshoot.
export function pop(t, start = 0, dur = frames(6)) {
  const x = progress(t, start, dur);
  return x <= 0 ? 0 : overshoot(x);
}

// Seeded hash in 0..1 and a seeded sequence; the same seed always gives the same numbers.
export function hash(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}
export function rand(seed = 1) {
  let a = (seed * 2654435761) >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let x = a;
    x = Math.imul(x ^ (x >>> 15), x | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

// Vietnamese number format: 1480000 -> "1.480.000", 3.5 -> "3,5".
export function viNumber(value, decimals = 0) {
  const [whole, frac] = Math.abs(value).toFixed(decimals).split(".");
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return (value < 0 ? "-" : "") + grouped + (frac ? "," + frac : "");
}
