// Pure-of-time motion helpers: every value depends only on the time passed in, so any frame renders alone.
import {manifest} from '../../lib/manifest';

export const clamp01 = (x: number): number => Math.min(1, Math.max(0, Number.isFinite(x) ? x : 0));
export const lerp = (a: number, b: number, x: number): number => a + (b - a) * x;
export const frames = (n: number): number => n / manifest.fps;
export const progress = (t: number, start: number, dur: number): number => clamp01((t - start) / Math.max(dur, 1e-3));

export type Curve = 'in' | 'out' | 'inOut' | 'linear';

/** Classic eases on 0..1. */
export function ease(x: number, kind: Curve = 'inOut'): number {
  x = clamp01(x);
  if (kind === 'in') {
    return x * x * x;
  }
  if (kind === 'out') {
    return 1 - (1 - x) ** 3;
  }
  if (kind === 'linear') {
    return x;
  }
  return x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2;
}

/**
 * Camera flight ease measured on the reference: speed rises as sin^2 to its peak at `peak` (0..1) and falls as cos^2,
 * zero speed at both ends. peak 0.45 is the common flight, 0.7 the hard stop, 0.1 the opening crane.
 */
export function flight(x: number, peak = 0.45): number {
  x = clamp01(x);
  const p = Math.min(0.95, Math.max(0.05, peak));
  if (x <= p) {
    return x - (p / Math.PI) * Math.sin((Math.PI * x) / p);
  }
  return p + (x - p) + ((1 - p) / Math.PI) * Math.sin((Math.PI * (x - p)) / (1 - p));
}
export const FLIGHT_PEAK: Record<string, number> = {inOut: 0.45, stop: 0.7, open: 0.1, drift: 0.5};

/** Overshoot ease: rises to 1 + over at fraction `at`, then settles to 1. */
export function overshoot(x: number, {over = 0.037, at = 0.6}: {over?: number; at?: number} = {}): number {
  x = clamp01(x);
  if (x <= at) {
    return (1 + over) * ease(x / at, 'out');
  }
  return 1 + over * (1 - ease((x - at) / (1 - at), 'inOut'));
}

/** Scale of a pop-in from 0 with a small overshoot (about 4 %, the 3D overshoot is not measured). */
export function pop(t: number, start = 0, dur = 0.3): number {
  const x = progress(t, start, dur);
  return x <= 0 ? 0 : overshoot(x, {over: 0.04, at: 0.65});
}

/** Seeded hash in 0..1; the same seed always gives the same number. */
export function hash(n: number): number {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

/** A seeded sequence; the same seed always gives the same numbers. The only source of variation allowed in vignettes. */
export function rand(seed = 1): () => number {
  let a = (seed * 2654435761) >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let x = a;
    x = Math.imul(x ^ (x >>> 15), x | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

/** Vietnamese number format: 1480000 -> "1.480.000", 3.5 -> "3,5". */
export function viNumber(value: number, decimals = 0): string {
  const [whole, frac] = Math.abs(value).toFixed(decimals).split('.');
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return (value < 0 ? '-' : '') + grouped + (frac ? ',' + frac : '');
}
