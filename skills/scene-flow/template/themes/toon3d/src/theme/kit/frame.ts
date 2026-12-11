// The frame size and the vignette clock. Both read src/manifest.json, which build.py writes from meta.json and vignettes.json.
import {createContext, useContext} from 'react';
import {useCurrentFrame} from 'remotion';
import {manifest} from '../../lib/manifest';

export const W = manifest.width;
export const H = manifest.height;

export type LightRow = {time: string; dim: number};

export type VignetteRow = {
  id: string;
  t: number;
  end: number;
  in: {kind: 'cut' | 'move' | 'light'; dur: number; ease?: string; open?: boolean; occlude?: boolean | string; to?: string};
  beats: Record<string, number>;
  light: {from: LightRow; to: LightRow};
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
  /** Seconds since the start of the vignette. A vignette that leaves in a flight stays at its end time. */
  t: number;
  /** Seconds from the vignette start to a beat named in vignettes.json. */
  beat: (name: string) => number;
};

/** The vignette that wraps the caller, and the local time it is frozen at, or null when it follows the frame. */
export const VignetteContext = createContext<{id: string; frozen: number | null} | null>(null);

/** The clock of the vignette that wraps the caller. Reads the frame, never a wall clock. */
export function useVignetteClock(id?: string): VignetteClock {
  const frame = useCurrentFrame();
  const wrapped = useContext(VignetteContext);
  const own = id ?? wrapped?.id;
  const rows = vignetteRows();
  const index = rows.findIndex((row) => row.id === own);
  if (index < 0) {
    throw new Error(`toon3d: no vignette ${JSON.stringify(own)} in src/manifest.json theme.vignettes`);
  }
  const row = rows[index];
  return {
    id: row.id,
    index,
    t: wrapped?.frozen ?? frame / manifest.fps - row.t,
    beat(name) {
      if (!Object.hasOwn(row.beats, name)) {
        throw new Error(`toon3d: vignette ${row.id} has no beat ${JSON.stringify(name)}`);
      }
      return row.beats[name] - row.t;
    },
  };
}

/** Seconds from the start of vignette `id` to its beat `name`. A pure lookup for pose and state functions. */
export function beatAt(id: string, name: string): number {
  const row = vignetteRows().find((r) => r.id === id);
  if (!row || !Object.hasOwn(row.beats, name)) {
    throw new Error(`toon3d: vignette ${id} has no beat ${JSON.stringify(name)}`);
  }
  return row.beats[name] - row.t;
}
