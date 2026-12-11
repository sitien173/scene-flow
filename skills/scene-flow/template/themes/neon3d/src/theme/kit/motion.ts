// Motion helpers. Every helper is a pure function of the time it is given; none keeps state between frames.
import * as THREE from 'three';
import {glow, PALETTE} from './look';

export const clamp01 = (x: number): number => Math.min(1, Math.max(0, Number.isFinite(x) ? x : 0));
export const lerp = (a: number, b: number, x: number): number => a + (b - a) * x;

const CURVES = {
  linear: (x: number) => x,
  in: (x: number) => x * x * x,
  out: (x: number) => 1 - (1 - x) ** 3,
  inOut: (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2),
  back: (x: number) => 1 + 2.70158 * (x - 1) ** 3 + 1.70158 * (x - 1) ** 2,
};
export type Curve = keyof typeof CURVES;

/** ease(x, "inOut") with x clamped to 0..1; progress(t, start, dur) maps a time into that range. */
export function ease(x: number, kind: Curve = 'inOut'): number {
  return (CURVES[kind] || CURVES.inOut)(clamp01(x));
}
export const progress = (t: number, start: number, dur: number): number => clamp01((t - start) / Math.max(dur, 1e-3));

/** Scale for a pop-in that starts at `start`: 0 before, overshoots, settles at 1. */
export function pop(t: number, start = 0, dur = 0.55): number {
  const x = progress(t, start, dur);
  return x <= 0 ? 0 : x >= 1 ? 1 : CURVES.back(x);
}

/** mulberry32: the only seeded source of variation allowed in vignettes. */
export function rand(seed = 1): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let x = a;
    x = Math.imul(x ^ (x >>> 15), x | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

export type Vec3 = THREE.Vector3 | [number, number, number];
const v3 = (p: Vec3 | undefined): THREE.Vector3 => (p instanceof THREE.Vector3 ? p : new THREE.Vector3(...(p ?? [0, 0, 0])));

/** Camera moves from `from` to `to` between start and start + dur, always looking at `look` (or from lookFrom to look). */
export function dolly(
  camera: THREE.Camera,
  t: number,
  {
    from,
    to,
    look = [0, 1, 0],
    lookFrom,
    start = 0,
    dur = 4,
    curve = 'inOut',
  }: {from: Vec3; to: Vec3; look?: Vec3; lookFrom?: Vec3; start?: number; dur?: number; curve?: Curve},
): void {
  const x = ease(progress(t, start, dur), curve);
  camera.position.lerpVectors(v3(from), v3(to), x);
  camera.lookAt(new THREE.Vector3().lerpVectors(v3(lookFrom || look), v3(look), x));
}

/** Camera on a circle around `center`. angle is in radians at start, turning `speed` radians per second. */
export function orbit(
  camera: THREE.Camera,
  t: number,
  {
    center = [0, 1, 0],
    radius = 8,
    height = 3,
    angle = 0,
    speed = 0.15,
    look,
  }: {center?: Vec3; radius?: number; height?: number; angle?: number; speed?: number; look?: Vec3} = {},
): void {
  const c = v3(center);
  const a = angle + speed * t;
  camera.position.set(c.x + Math.sin(a) * radius, c.y + height, c.z + Math.cos(a) * radius);
  camera.lookAt(look ? v3(look) : c);
}

export type Pixels = {object: THREE.InstancedMesh; update: (t: number) => void};

/** Glowing pixel cubes rising from a base point, fading as they climb. */
export function pixels({
  color = PALETTE.accent,
  count = 24,
  origin = [0, 0, 0],
  spread = 0.6,
  height = 2.2,
  size = 0.07,
  speed = 0.35,
  seed = 7,
}: {
  color?: string;
  count?: number;
  origin?: Vec3;
  spread?: number;
  height?: number;
  size?: number;
  speed?: number;
  seed?: number;
} = {}): Pixels {
  const r = rand(seed);
  const seeds = Array.from({length: count}, () => [r(), r() * Math.PI * 2, 0.4 + r() * 0.6]);
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(size, size, size), glow(color, 2.4), count);
  const base = v3(origin);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const s = new THREE.Vector3();
  const p = new THREE.Vector3();
  function update(t: number): void {
    seeds.forEach(([phase, angle, k], i) => {
      const life = (t * speed * k + phase) % 1;
      const radius = spread * (0.3 + 0.7 * k) * (0.4 + life);
      p.set(base.x + Math.cos(angle + life * 2) * radius, base.y + life * height, base.z + Math.sin(angle + life * 2) * radius);
      s.setScalar(Math.max(0.001, 1 - life));
      mesh.setMatrixAt(i, m.compose(p, q, s));
    });
    mesh.instanceMatrix.needsUpdate = true;
  }
  update(0);
  return {object: mesh, update};
}

export type Trail = {object: THREE.Group; curve: THREE.CatmullRomCurve3; update: (t: number, at?: number) => void};

/** A glowing segment that travels along a curve through `points`. A dim tube shows the whole path. */
export function trail(
  points: Vec3[],
  {
    color = PALETTE.accent,
    radius = 0.05,
    length = 0.25,
    speed = 0.3,
    dim = 0.22,
    closed = false,
    segments = 160,
  }: {color?: string; radius?: number; length?: number; speed?: number; dim?: number; closed?: boolean; segments?: number} = {},
): Trail {
  const curve = new THREE.CatmullRomCurve3(points.map(v3), closed);
  const geometry = new THREE.TubeGeometry(curve, segments, radius, 8, closed);
  const group = new THREE.Group();
  const path = new THREE.Mesh(geometry, glow(color, dim));
  const head = new THREE.Mesh(geometry.clone(), glow(color, 3.2));
  group.add(path, head);
  const perSegment = 8 * 6;
  // update(t) loops by default. update(t, x) places the segment end at fraction x of the path.
  function update(t: number, at?: number): void {
    const x = at === undefined ? (t * speed) % 1 : clamp01(at);
    const end = Math.round(x * segments);
    const begin = Math.max(0, end - Math.round(length * segments));
    head.visible = end > begin;
    head.geometry.setDrawRange(begin * perSegment, (end - begin) * perSegment);
    path.visible = dim > 0;
  }
  update(0);
  return {object: group, curve, update};
}

export type Typed = {text: string; visible: boolean; caret: boolean};

/** Typewriter state at time t: the text types from `start` at `cps` characters per second. */
export function typed(text: string, t: number, {start = 0, cps = 18, caret = true} = {}): Typed {
  const chars = [...text];
  const n = Math.max(0, Math.min(chars.length, Math.floor((t - start) * cps)));
  return {
    text: chars.slice(0, n).join(''),
    visible: t >= start,
    caret: caret && (n < chars.length || Math.floor(t * 2.2) % 2 === 0),
  };
}
