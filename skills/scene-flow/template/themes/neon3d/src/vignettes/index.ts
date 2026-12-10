import type {FC} from 'react';
import * as aware from './aware';
import * as hack from './hack';
import * as hide from './hide';
import * as intro from './intro';
import * as metr from './metr';
import * as monitor from './monitor';
import * as o3 from './o3';
import * as reward from './reward';
import * as watch from './watch';

/** The typed line of a vignette. `start` is a beat name from vignettes.json, or seconds from the vignette start. */
export type Label = {text: string; start: string | number; glow: string};

type Module = {Vignette: FC<{id: string}>; LABEL?: Label; PORTAL_COLOR?: string};

// One module per vignette id in vignettes.json. A new vignette adds its import and its row here.
const MODULES: Record<string, Module> = {aware, hack, hide, intro, metr, monitor, o3, reward, watch};

export const VIGNETTES: Record<string, FC<{id: string}>> = Object.fromEntries(
  Object.entries(MODULES).map(([id, m]) => [id, m.Vignette]),
);
export const LABELS: Record<string, Label | undefined> = Object.fromEntries(Object.entries(MODULES).map(([id, m]) => [id, m.LABEL]));
/** The color a fly into the next vignette fills the frame with. A vignette followed by a fly must export PORTAL_COLOR. */
export const PORTAL_COLORS: Record<string, string | undefined> = Object.fromEntries(
  Object.entries(MODULES).map(([id, m]) => [id, m.PORTAL_COLOR]),
);
