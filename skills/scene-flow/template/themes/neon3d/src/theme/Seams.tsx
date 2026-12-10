import type {FC} from 'react';
import {useThree} from '@react-three/fiber';
import {useContext, useLayoutEffect, useMemo} from 'react';
import {useCurrentFrame} from 'remotion';
import * as THREE from 'three';
import {manifest} from '../lib/manifest';
import {toFrames} from '../lib/time';
import {FLASH_CAP} from './kit/bloom';
import {activeIndex, PortalContext, type VignetteRow} from './kit/frame';
import {progress} from './kit/motion';

// neon3d transitions. A vignette change is one of three kinds, set per row in vignettes.json:
//   cut    a hard cut
//   fly    the camera dives into the portal object of the vignette that ends, until its color fills the frame,
//          then pulls back out of that color in the next vignette
//   flash  a capped white flash with glitch slices, centered on the cut
// transitionAt() holds the numbers. FlyCamera moves the camera and Post (kit/bloom.tsx) draws the screen effects.
// The cut into the end card is a blur push of the DOM wrapper, which <Seams /> draws from manifest.seams.

export const PULLBACK = 0.7;

const smooth = (a: number, b: number, x: number): number => {
  const k = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return k * k * (3 - 2 * k);
};

export type Transition = {
  index: number;
  /** Set during a dive: how far the camera is on its way into the portal, 0..1. */
  dive: number | null;
  /** Set during a pull back: how far the camera is on its way out, 0..1. */
  pull: number | null;
  tintAmount: number;
  tintOf: string | null;
  flash: number;
  glitch: number;
};

/** What the screen does at `time` seconds. `portalOf` gives the portal color of a vignette id. */
export function transitionAt(time: number, rows: VignetteRow[], portalOf: Record<string, string | undefined>): Transition {
  const k = activeIndex(time, rows);
  const v = rows[k];
  const next = rows[k + 1];
  const out: Transition = {index: k, dive: null, pull: null, tintAmount: 0, tintOf: null, flash: 0, glitch: 0};
  if (next && next.in.kind === 'fly' && time > next.t - next.in.dur) {
    const u = (time - (next.t - next.in.dur)) / next.in.dur;
    out.dive = u;
    out.tintAmount = smooth(0.6, 1, u);
    out.tintOf = portalOf[v.id] ?? null;
    if (!out.tintOf) {
      throw new Error(`neon3d: vignette ${v.id}: ${next.id} flies in, so ${v.id} needs a PORTAL_COLOR export`);
    }
  } else if (k > 0 && v.in.kind === 'fly' && time < v.t + PULLBACK) {
    const u = (time - v.t) / PULLBACK;
    out.pull = u;
    out.tintAmount = 1 - smooth(0, 0.55, u);
    out.tintOf = portalOf[rows[k - 1].id] ?? null;
  }
  for (const j of [k, k + 1]) {
    const w = rows[j];
    if (!j || !w || w.in.kind !== 'flash') {
      continue;
    }
    const d = Math.abs(time - w.t) / (w.in.dur / 2);
    if (d >= 1) {
      continue;
    }
    out.flash = Math.max(out.flash, FLASH_CAP * (1 - d) ** 2);
    if (w.in.glitch !== false) {
      out.glitch = Math.max(out.glitch, 1 - d);
    }
  }
  return out;
}

/** The fill color of a portal: its color, scaled to a bright fill. */
export function portalFill(hex: string): THREE.Color {
  const color = new THREE.Color(hex);
  const top = Math.max(color.r, color.g, color.b, 1e-3);
  return color.multiplyScalar(1.1 / top);
}

const look = new THREE.Camera();
const target = new THREE.Vector3();
const forward = new THREE.Vector3();

/**
 * Moves the camera for a fly. Render it after the vignette: the vignette sets the camera pose from scratch on every
 * frame, and this adds the dive or the pull back on top.
 * The render pass copies the pose of the vignette. The layout effect runs after React Three Fiber has committed the
 * transforms of all objects, so the portal world position is the same for a cold seek and a warm seek. The effect
 * reads the copied pose, so running it again for the same frame gives the same camera.
 */
export const FlyCamera: FC<{rows: VignetteRow[]; time: number}> = ({rows, time}) => {
  const camera = useThree((state) => state.camera);
  const portal = useContext(PortalContext);
  const base = useMemo(() => ({position: new THREE.Vector3(), quaternion: new THREE.Quaternion()}), []);
  base.position.copy(camera.position);
  base.quaternion.copy(camera.quaternion);
  useLayoutEffect(() => {
    const k = activeIndex(time, rows);
    const v = rows[k];
    const next = rows[k + 1];
    camera.position.copy(base.position);
    camera.quaternion.copy(base.quaternion);
    if (next && next.in.kind === 'fly' && time > next.t - next.in.dur) {
      if (!portal.current) {
        throw new Error(`neon3d: vignette ${v.id}: ${next.id} flies in, so the vignette must set the portal`);
      }
      const u = (time - (next.t - next.in.dur)) / next.in.dur;
      portal.current.updateWorldMatrix(true, false);
      portal.current.getWorldPosition(target);
      look.position.copy(camera.position);
      look.lookAt(target);
      camera.quaternion.slerp(look.quaternion, smooth(0, 0.45, u));
      camera.position.lerp(target, 0.97 * u * u * u);
    } else if (k > 0 && v.in.kind === 'fly' && time < v.t + PULLBACK) {
      const u = (time - v.t) / PULLBACK;
      forward.set(0, 0, -1).applyQuaternion(camera.quaternion);
      camera.position.addScaledVector(forward, 2.6 * (1 - u) ** 3);
    }
    camera.updateMatrixWorld();
  });
  return null;
};

type SeamRow = (typeof manifest.seams)[number];

/** Blur push between two wrappers: the old one grows, blurs, and fades out, the new one settles in. */
export const Seams: FC = () => {
  const frame = useCurrentFrame();
  const {fps, seams} = manifest;
  const t = frame / fps;
  const rules: string[] = [];
  for (const seam of seams as SeamRow[]) {
    const cutFrame = toFrames(seam.cut, fps);
    const blur = seam.blur ?? 10;
    const dir = seam.exit?.dir ?? 1;
    if (seam.exit?.selector && t >= seam.cut - EXIT_DUR && frame < cutFrame) {
      const p = progress(t, seam.cut - EXIT_DUR, EXIT_DUR - 1 / fps);
      const e = p * p * p;
      rules.push(
        `${seam.exit.selector} { opacity: ${(1 - e).toFixed(4)}; transform: scale(${(1 + 0.08 * dir * e).toFixed(4)}); filter: blur(${(blur * e).toFixed(2)}px); }`,
      );
    }
    if (seam.entry?.selector && frame >= cutFrame && t < seam.cut + ENTRY_DUR) {
      const p = progress(t, seam.cut, ENTRY_DUR);
      const e = 1 - (1 - p) ** 4;
      rules.push(
        `${seam.entry.selector} { opacity: ${e.toFixed(4)}; transform: scale(${(1 - 0.06 * dir * (1 - e)).toFixed(4)}); filter: blur(${(blur * (1 - e)).toFixed(2)}px); }`,
      );
    }
  }
  return rules.length ? <style>{rules.join('\n')}</style> : null;
};

const EXIT_DUR = 0.25;
const ENTRY_DUR = 0.35;
