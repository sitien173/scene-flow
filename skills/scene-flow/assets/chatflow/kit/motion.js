// chatflow kit: timing and easing. Every value is measured on the reference app film, which runs at 30 fps;
// F() turns its frame counts into seconds, so a project at another frame rate keeps the measured durations.
export const F = (frames) => frames / 30;
export const clamp01 = (x) => Math.min(1, Math.max(0, x));
export const lerp = (a, b, p) => a + (b - a) * p;
// progress of [t0, t0 + d] at time t, 0 before and 1 after
export const span = (t, t0, d) => (d <= 0 ? (t >= t0 ? 1 : 0) : clamp01((t - t0) / d));

export const ease = {
  linear: (p) => p,
  inQuad: (p) => p * p,
  inCubic: (p) => p * p * p,
  outCubic: (p) => 1 - (1 - p) ** 3,
  outQuart: (p) => 1 - (1 - p) ** 4,
  inOutSine: (p) => (1 - Math.cos(Math.PI * p)) / 2,
  inOutCubic: (p) => (p < 0.5 ? 4 * p * p * p : 1 - (-2 * p + 2) ** 3 / 2),
  outExpo: (p) => (p >= 1 ? 1 : 1 - 2 ** (-10 * p)),
};

// P04 icon pop: from 0.5 to a 1.06 peak in 4 frames, settling to 1 by 8 frames
export function pop(dt) {
  if (dt <= 0) return 0.5;
  if (dt < F(4)) return lerp(0.5, 1.06, ease.outCubic(dt / F(4)));
  return lerp(1.06, 1, ease.inOutCubic(span(dt, F(4), F(4))));
}

// a frame time's position in a loop of period seconds, 0 to 1; a pure function of t, so seeks in any order agree
export const loop = (t, period) => (((t / period) % 1) + 1) % 1;
