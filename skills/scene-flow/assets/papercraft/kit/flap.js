// Hinge progress as a pure function of time. At load, the unchanged upstream FlapSpring (paper-motion.js) is stepped
// at 240 Hz into one table per size bucket and direction. flapAt(t, size, up) reads the table, so a frame never
// depends on the frames before it: any seek order gives the same picture.
// p: 0 = lying flat on the page, 1 = upright, above 1 = the overshoot of the quiver.
import { FlapSpring } from "./paper-motion.js";

export const HZ = 240;
const SECONDS = 3;   // a rise is still by about 1.05 s, a fall lands by about 0.67 s (measured on FlapSpring)
// FlapSpring clamps size to 0.12 .. 0.7; four buckets cover that range evenly
export const BUCKETS = [0.12, 0.313, 0.507, 0.7];

function table(size, up) {
  const s = new FlapSpring({ p: up ? 0 : 1, size });
  s.set(up ? 1 : 0);
  const out = new Float64Array(HZ * SECONDS + 1);
  out[0] = s.p;
  for (let i = 1; i < out.length; i++) out[i] = s.step(1 / HZ);
  return out;
}

const TABLES = BUCKETS.map(size => ({ up: table(size, true), down: table(size, false) }));

export function bucketOf(size = 0.4) {
  let best = 0;
  for (let i = 1; i < BUCKETS.length; i++) if (Math.abs(BUCKETS[i] - size) < Math.abs(BUCKETS[best] - size)) best = i;
  return best;
}

// t: seconds since the hinge was set (up: to stand, else: to fold flat). Before 0 the hinge has not moved yet.
export function flapAt(t, size = 0.4, up = true) {
  const tab = TABLES[bucketOf(size)][up ? "up" : "down"];
  if (!(t > 0)) return tab[0];
  const x = t * HZ, i = Math.floor(x);
  if (i >= tab.length - 1) return tab[tab.length - 1];
  return tab[i] + (tab[i + 1] - tab[i]) * (x - i);
}
