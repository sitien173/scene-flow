import type {FC} from 'react';
import {useCurrentFrame} from 'remotion';
import {manifest} from '../lib/manifest';
import {toFrames} from '../lib/time';
import {moduleOf, type WorldKey, type WorldState} from '../vignettes';
import {type Cam, camOf, diveCam, lookCam, placeCam} from './kit/camera';
import {timeOfDay} from './kit/fx';
import {activeIndex, type VignetteRow} from './kit/frame';
import {type LightState, PALETTE} from './kit/look';
import {ease, FLIGHT_PEAK, flight, progress} from './kit/motion';
import {PASS_EDGE} from './kit/setting';
import * as THREE from 'three';

// toon3d transitions. A vignette change is one of three kinds, set per row in vignettes.json:
//   cut    a hard cut
//   move   the camera flies from the pose where the old vignette ends to the pose of the new one, with the measured speed
//          profile. In one world the flight is one move. Between two worlds the camera dives into the old world, a wall
//          surface sweeps across the lens, and the camera backs out of the new world.
//   light  the light changes between two presets (day, dusk, night) over the transition
// The first vignette opens with a crane from high above onto its first pose. frameAt() holds the numbers: it is a pure
// function of time, and the camera, the light, the world state, and the overlays all come from it. The cut into the end
// card is a blur push of the DOM wrapper, which <Seams /> draws from manifest.seams.

const FILL = 1.5 / 30; // a pass-through's near surface fills the frame for about 3 frames (measured 1-4) around mid-flight
const PUSH = 3; // world units the camera dives in and backs out on a pass-through between worlds
const RISE = 6; // the opening crane starts this many units above the first pose

export type Extras = {index: number; /** Local time that the vignette stays at, or null to follow the frame. */ frozen: number | null};

export type Frame = {
  /** Index of the vignette on screen. */
  index: number;
  /** The world to draw, and the state of its props. */
  world: WorldKey;
  state: WorldState;
  /** The camera to draw with, and the camera that the 2D overlays project through. */
  view: Cam;
  overlay: Cam;
  /** Color of the near surface that fills the lens, and where it is in its sweep, or null. */
  fill: {color: string; s: number} | null;
  /** The vignettes whose own objects are drawn. */
  extras: Extras[];
  light: LightState;
};

/** What the screen shows at `time` seconds. A pure function of time. */
export function frameAt(time: number, rows: VignetteRow[]): Frame {
  time = Number.isFinite(time) ? Math.max(0, time) : 0;
  const k = activeIndex(time, rows);
  const v = rows[k];
  const here = moduleOf(v.id);
  const prevRow = k > 0 ? rows[k - 1] : null;
  const prev = prevRow ? moduleOf(prevRow.id) : null;
  const tr = v.in;
  const u = tr.kind === 'cut' ? 1 : Math.min(1, (time - v.t) / tr.dur);
  const moving = prev !== null && tr.kind === 'move' && u < 1;
  const sameWorld = moving && prev !== null && prev.WORLD === here.WORLD;
  const local = time - v.t;
  const to = camOf(here.pose(local));
  const peak = FLIGHT_PEAK[tr.ease ?? ''] ?? FLIGHT_PEAK.inOut;
  const fillColor = typeof tr.occlude === 'string' ? tr.occlude : PALETTE.wall;
  const near = Math.abs(u - 0.5) * tr.dur < FILL * (1 + PASS_EDGE);

  let view = to;
  let overlay = to;
  let fill: Frame['fill'] = null;
  let outgoing = false; // the camera dives into the old world: draw the old world
  if (moving && prevRow && prev) {
    const from = camOf(prev.pose(v.t - prevRow.t));
    if (sameWorld) {
      view = overlay = placeCam(from, to, flight(u, peak));
      if (tr.occlude && near) {
        fill = {color: fillColor, s: ((u - 0.5) * tr.dur) / FILL};
      }
    } else {
      // different worlds: dive into the outgoing world, a near surface fills the frame, back out into the new one
      if (near) {
        fill = {color: fillColor, s: ((u - 0.5) * tr.dur) / FILL};
      }
      if (u < 0.5) {
        outgoing = true;
        view = diveCam(from, PUSH * ease(u / 0.5, 'in'));
      } else {
        view = overlay = diveCam(to, PUSH * (1 - ease((u - 0.5) / 0.5, 'out')));
      }
    }
  } else if (k === 0 && tr.kind === 'move' && tr.open && u < 1) {
    // opening crane: from high above the first pose down onto it, speed peak at 10 %
    const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(to.quaternion);
    const start = to.position.clone().add(new THREE.Vector3(0, RISE, RISE * 0.6));
    const from = lookCam(start, to.position.clone().addScaledVector(forward, 10), to.fov);
    view = overlay = placeCam(from, to, flight(u, FLIGHT_PEAK.open));
  }

  // light: ramps from the previous state over the transition; a move ramps with its flight
  const lx = tr.kind === 'light' ? ease(u, 'inOut') : tr.kind === 'move' ? flight(u, peak) : 1;
  const light = timeOfDay(v.light.from.time, v.light.to.time, lx, {fromDim: v.light.from.dim, toDim: v.light.to.dim});

  // the outgoing world keeps the state its vignette ended in; the incoming world follows the current vignette
  const worldOwner = outgoing && prevRow && prev ? {m: prev, t: v.t - prevRow.t} : {m: here, t: local};
  const extras: Extras[] = [];
  if (outgoing && prevRow) {
    extras.push({index: k - 1, frozen: v.t - prevRow.t});
  } else {
    if (sameWorld && prevRow) {
      extras.push({index: k - 1, frozen: v.t - prevRow.t});
    }
    extras.push({index: k, frozen: null});
  }
  return {
    index: k,
    world: worldOwner.m.WORLD as WorldKey,
    state: worldOwner.m.state(worldOwner.t),
    view,
    overlay,
    fill,
    extras,
    light,
  };
}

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
