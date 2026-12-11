// The frame size and the vignette clock. Both read src/manifest.json, which build.py writes from meta.json and vignettes.json.
import {createContext, useContext} from 'react';
import {useThree} from '@react-three/fiber';
import {useCurrentFrame} from 'remotion';
import type * as THREE from 'three';
import {manifest} from '../../lib/manifest';

export const W = manifest.width;
export const H = manifest.height;

export type VignetteRow = {
  id: string;
  t: number;
  end: number;
  in: {kind: 'cut' | 'fly' | 'flash'; dur: number; glitch?: boolean};
  beats: Record<string, number>;
};

export const vignetteRows = (): VignetteRow[] => (manifest.theme.vignettes ?? []) as VignetteRow[];

/** Index of the vignette that is on screen at `time` seconds. */
export function activeIndex(time: number, rows: VignetteRow[] = vignetteRows()): number {
  let k = 0;
  while (k + 1 < rows.length && time >= rows[k + 1].t) {
    k++;
  }
  return k;
}

export type VignetteClock = {
  id: string;
  index: number;
  /** Seconds since the start of the vignette. */
  t: number;
  /** Seconds from the vignette start to a beat named in vignettes.json. */
  beat: (name: string) => number;
  /** Seconds from the vignette start to a cue named in src/manifest.json, such as `metr-task`. */
  cue: (name: string) => number;
};

export const VignetteContext = createContext<string | null>(null);

/** The clock of the vignette that wraps the caller. Reads the frame, never a wall clock. */
export function useVignetteClock(id?: string): VignetteClock {
  const frame = useCurrentFrame();
  const wrapped = useContext(VignetteContext);
  const own = id ?? wrapped;
  const rows = vignetteRows();
  const index = rows.findIndex((row) => row.id === own);
  if (index < 0) {
    throw new Error(`neon3d: no vignette ${JSON.stringify(own)} in src/manifest.json theme.vignettes`);
  }
  const row = rows[index];
  return {
    id: row.id,
    index,
    t: frame / manifest.fps - row.t,
    beat(name) {
      if (!Object.hasOwn(row.beats, name)) {
        throw new Error(`neon3d: vignette ${row.id} has no beat ${JSON.stringify(name)}`);
      }
      return row.beats[name] - row.t;
    },
    cue(name) {
      if (!Object.hasOwn(manifest.t, name)) {
        throw new Error(`neon3d: cue ${name} is not in src/manifest.json (vignette ${row.id})`);
      }
      return manifest.t[name] - row.t;
    },
  };
}

/** The portal object of the vignette on screen: the object a `fly` transition dives into. Set by the vignette. */
export const PortalContext = createContext<{current: THREE.Object3D | null}>({current: null});

/** The camera of the canvas. Every vignette shares it, so a vignette sets its field of view and then its pose on every frame. */
export function useCamera(fov = 40): THREE.PerspectiveCamera {
  const camera = useThree((state) => state.camera) as THREE.PerspectiveCamera;
  if (camera.fov !== fov) {
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }
  return camera;
}
