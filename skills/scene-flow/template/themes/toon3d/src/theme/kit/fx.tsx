// 3D effects measured on the reference: energy beads along a path, pop-in, counter, time of day.
import type {FC} from 'react';
import * as THREE from 'three';
import {manifest} from '../../lib/manifest';
import {canvasTexture, type LightState, PRESETS, useModel} from './look';
import {clamp01, frames, lerp, pop, progress, viNumber} from './motion';
import type {Vec3} from './camera';

const H = manifest.height;

/** World units per screen pixel for a point `distance` units from a camera of vertical fov degrees, at the frame height. */
export const pxToWorld = (px: number, distance = 8, fov = 40): number => (px * 2 * distance * Math.tan((fov * Math.PI) / 360)) / H;

let haloTexture: THREE.CanvasTexture | undefined;
function haloMap(): THREE.CanvasTexture {
  haloTexture ??= canvasTexture(128, 128, (g, w, h) => {
    const grad = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    grad.addColorStop(0, 'rgba(255,255,255,0.9)');
    grad.addColorStop(0.4, 'rgba(255,255,255,0.35)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
  });
  haloTexture.userData.shared = true;
  return haloTexture;
}

export type BeadsOptions = {
  distance?: number;
  fov?: number;
  color?: string;
  glow?: string;
  start?: number;
  end?: number;
  closed?: boolean;
  speed?: number;
  spacing?: number;
  reverse?: boolean;
  onTop?: boolean;
};

/**
 * Energy beads running along points (world [x, y, z] list). Measured: white cores 25-29 x 14-15 px, 75 px apart,
 * 7.8 px per frame (235 px/s), easing in from rest over about 3 frames, no tail, a halo of about 18 px.
 * Sizes are set for a camera `distance` units away (fov 40); pass the shot's distance so the pixels match.
 * Beads run inside their pipe; pass onTop: true to draw them over the pipe where nothing else stands in front.
 * Returns { group, update(t) }; beads show from start until end (seconds, local time).
 */
export function beads(
  points: Vec3[],
  {distance = 8, fov = 40, color = '#FFFFFF', glow = '#FFF6C8', start = 0, end = Infinity, closed = false, speed, spacing, reverse = false, onTop = false}: BeadsOptions = {},
) {
  const px = (n: number) => pxToWorld(n, distance, fov);
  const curve = new THREE.CatmullRomCurve3(
    points.map((p) => new THREE.Vector3(...p)),
    closed,
    'catmullrom',
    0.2,
  );
  const length = curve.getLength();
  const step = spacing ?? px(75);
  const rate = speed ?? px(235);
  const count = Math.max(1, Math.floor(length / step));
  const radius = px(7.25);
  const core = new THREE.CapsuleGeometry(radius, Math.max(1e-4, px(27) - 2 * radius), 4, 8);
  const coreMaterial = new THREE.MeshBasicMaterial({color, transparent: true, depthTest: !onTop});
  const haloMaterial = new THREE.SpriteMaterial({map: haloMap(), color: glow, transparent: true, depthWrite: false, depthTest: !onTop, blending: THREE.AdditiveBlending});
  const group = new THREE.Group();
  const items: {mesh: THREE.Mesh; halo: THREE.Sprite}[] = [];
  for (let i = 0; i < count; i++) {
    const mesh = new THREE.Mesh(core, coreMaterial);
    mesh.userData.noInk = true;
    const halo = new THREE.Sprite(haloMaterial);
    halo.scale.setScalar(px(27 + 36));
    if (onTop) {
      mesh.renderOrder = halo.renderOrder = 2;
    }
    group.add(mesh, halo);
    items.push({mesh, halo});
  }
  const ramp = frames(3);
  const up = new THREE.Vector3(0, 1, 0);
  const tangent = new THREE.Vector3();
  function update(t: number): void {
    const on = t >= start && t < end;
    group.visible = on;
    if (!on) {
      return;
    }
    const tau = t - start;
    const run = tau < ramp ? (rate * tau * tau) / (2 * ramp) : rate * (tau - ramp / 2);
    const fade = clamp01(tau / ramp);
    coreMaterial.opacity = fade;
    haloMaterial.opacity = fade;
    items.forEach(({mesh, halo}, i) => {
      let s = ((((run + i * step) % length) + length) % length) / length;
      if (reverse) {
        s = 1 - s;
      }
      const p = curve.getPointAt(s);
      curve.getTangentAt(s, tangent);
      mesh.position.copy(p);
      mesh.quaternion.setFromUnitVectors(up, tangent.normalize());
      halo.position.copy(p);
    });
  }
  update(start);
  return {group, update, curve};
}

/** Beads as a component: built once for the options, posed from the local time t. */
export const Beads: FC<{points: Vec3[]; options: BeadsOptions; t: number}> = ({points, options, t}) => {
  const flow = useModel(() => beads(points, options), [points, options.start, options.end, options.color, options.distance]);
  flow.update(t);
  return <primitive object={flow.group} />;
};

/** Pop-in: scales object from 0 to its own scale with a small overshoot (about 4 %) over dur seconds from start. */
export function popIn(object: THREE.Object3D, t: number, start = 0, {dur = 0.3}: {dur?: number} = {}): void {
  object.userData.baseScale ??= object.scale.clone();
  const s = pop(t, start, dur);
  object.visible = s > 0;
  object.scale.copy(object.userData.baseScale as THREE.Vector3).multiplyScalar(Math.max(s, 1e-4));
}

/** The span of popSeq: a cluster pops in one after another; the measured cluster takes 62 frames from first to last. */
export const POP_SPAN = frames(62);

/** Start time of item i of n in a popSeq that starts at `start`. */
export function popStart(i: number, n: number, start: number, span = POP_SPAN, dur = 0.3): number {
  const gap = n > 1 ? Math.max(0, span - dur) / (n - 1) : 0;
  return start + i * gap;
}

/** A counter that jumps in steps from `from` to `to` between start and start + dur; returns value(t) as text, formatted the Vietnamese way. */
export function counter({from = 0, to = 100, start = 0, dur = 1.5, steps = 12, decimals = 0, prefix = '', suffix = ''}: {from?: number; to?: number; start?: number; dur?: number; steps?: number; decimals?: number; prefix?: string; suffix?: string} = {}) {
  return (t: number): string => {
    const x = Math.floor(progress(t, start, dur) * steps) / steps;
    return prefix + viNumber(lerp(from, to, x), decimals) + suffix;
  };
}

/**
 * A light state between two presets (day, dusk, night) at x in 0..1, with a brightness factor dim (local darkening:
 * about 0.68 of the light, 179 -> 121 luma). The stage applies it with look.ts applyLight.
 */
export function timeOfDay(from = 'day', to = from, x = 1, {fromDim = 1, toDim = 1}: {fromDim?: number; toDim?: number} = {}): LightState {
  const a = PRESETS[from] ?? PRESETS.day;
  const b = PRESETS[to] ?? PRESETS.day;
  x = clamp01(x);
  const tint = new THREE.Color(a.tint).lerp(new THREE.Color(b.tint), x);
  const sky = new THREE.Color(a.sky).lerp(new THREE.Color(b.sky), x);
  // Two lit presets blend their window colours. With one unlit preset, the lit colour fades on or off.
  const window = a.window && b.window ? new THREE.Color(a.window).lerp(new THREE.Color(b.window), x) : new THREE.Color(b.window ?? a.window ?? '#FFFFFF');
  const windowOn = a.window && b.window ? 1 : lerp(a.window ? 1 : 0, b.window ? 1 : 0, x);
  return {tint, sky, window, windowOn, dim: lerp(fromDim, toDim, x)};
}
