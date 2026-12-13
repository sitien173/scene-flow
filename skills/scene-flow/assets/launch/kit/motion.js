// launch kit: timing and easing. Every value is measured on the reference promo,
// which runs at 60 fps; F() turns its frame counts into seconds, so a project at 30 fps keeps the measured durations.
export const F = (frames) => frames / 60;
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
  inOutCubic: (p) => (p < 0.5 ? 4 * p * p * p : 1 - (-2 * p + 2) ** 3 / 2),
  outExpo: (p) => (p >= 1 ? 1 : 1 - 2 ** (-10 * p)),
};

// P12: the island panel unfolds on an underdamped spring, peak at 0.38 s with about 1% overshoot (measured)
const ZETA = 0.826, WD = Math.PI / 0.38, WN = WD / Math.sqrt(1 - ZETA * ZETA);
export function spring(dt) {
  if (dt <= 0) return 0;
  const k = Math.exp(-ZETA * WN * dt);
  return 1 - k * (Math.cos(WD * dt) + ((ZETA * WN) / WD) * Math.sin(WD * dt));
}

// P27: the end pull's progress, measured every 2 frames from the cut (60 fps), reaching 1 at 40 frames
const END_PULL = [0, 0.04, 0.09, 0.15, 0.32, 0.47, 0.58, 0.67, 0.74, 0.79, 0.83, 0.87, 0.9, 0.92, 0.94, 0.96, 0.97, 0.98, 0.99, 0.995, 1];
export const END_FRAMES = 40;
export function endPull(dt) {
  const x = Math.max(0, dt / F(2));
  const i = Math.floor(x);
  if (i >= END_PULL.length - 1) return 1;
  return lerp(END_PULL[i], END_PULL[i + 1], x - i);
}

// P01: the logo pops from 0.3 to a 1.08 peak at 19 frames and settles to 1.0 by 35 frames
export function logoPop(dt) {
  if (dt <= 0) return 0.3;
  if (dt < F(19)) return lerp(0.3, 1.08, ease.outCubic(dt / F(19)));
  return lerp(1.08, 1, ease.inOutCubic(span(dt, F(19), F(16))));
}

// a small pop for chips and devices: 0.6 to 1.04 and back to 1 in 0.3 s
export function pop(dt) {
  if (dt <= 0) return 0.6;
  if (dt < 0.18) return lerp(0.6, 1.04, ease.outCubic(dt / 0.18));
  return lerp(1.04, 1, ease.inOutCubic(span(dt, 0.18, 0.12)));
}
