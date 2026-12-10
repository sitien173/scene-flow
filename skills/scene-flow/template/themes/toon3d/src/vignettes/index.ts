import type {FC} from 'react';
import type {Pose} from '../theme/kit/camera';
import * as capillary from './capillary';
import * as condense from './condense';
import * as end from './end';
import * as evap from './evap';
import * as food from './food';
import * as loop from './loop';
import * as open from './open';
import * as pipe from './pipe';
import * as squeeze from './squeeze';
import type {CompressorState} from './models/compressor';

export type WorldKey = 'kitchen' | 'bench' | 'compressor';
export type WorldState = open.KitchenState | pipe.BenchState | CompressorState;

/**
 * One module per vignette id in vignettes.json. A vignette module exports:
 *   WORLD      the world it plays in; vignettes of one world fly into each other
 *   pose(t)    the camera pose at local time t, a pure function of t
 *   state(t)   the state of the shared world props at local time t
 *   Vignette   the objects only this vignette shows (inside the canvas), read the clock through useVignetteClock
 *   Overlay    the 2D callouts, cards, texts, and marks (DOM), drawn from the camera of the frame
 */
type Module = {
  WORLD: string;
  pose: (t: number) => Pose;
  state: (t: number) => WorldState;
  Vignette: FC<{id: string}>;
  Overlay: FC;
};

// A new vignette adds its import and its row here.
const MODULES: Record<string, Module> = {open, food, evap, pipe, squeeze, condense, capillary, loop, end} as Record<string, Module>;

export const VIGNETTES: Record<string, FC<{id: string}>> = Object.fromEntries(Object.entries(MODULES).map(([id, m]) => [id, m.Vignette]));
export const OVERLAYS: Record<string, FC> = Object.fromEntries(Object.entries(MODULES).map(([id, m]) => [id, m.Overlay]));

/** The world, the camera pose, and the world state of the vignette `id`. */
export function moduleOf(id: string): Module {
  const found = Object.hasOwn(MODULES, id) ? MODULES[id] : undefined;
  if (!found) {
    throw new Error(`toon3d: no module for vignette ${id} in src/vignettes/index.ts`);
  }
  return found;
}

/** The component of each world: the stage and the shared props. */
export const WORLDS: Record<WorldKey, FC<{state: never}>> = {
  kitchen: open.KitchenWorld as FC<{state: never}>,
  bench: pipe.BenchWorld as FC<{state: never}>,
  compressor: squeeze.CompressorWorld as FC<{state: never}>,
};
