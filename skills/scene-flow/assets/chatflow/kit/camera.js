// chatflow kit: the camera inside a shot. A cam row moves a .cf-cam wrapper to a zoom and a target over a number of
// frames on an ease-in-out, with an optional blur peak (P11 focus push, P16 push and pull, P24 pan and push). Rows on
// one wrapper chain: each starts from where the one before it ended; before the first, the camera is still.
import { span, ease, lerp, F } from "./motion.js";
import { FOCUS, boxIn, centre } from "./layout.js";

// rows: [[cam, selector, t0, zoom, targetSelector or null, frames, blur]] for one node, in any order
export function camera(node, rows, el) {
  const layer = node.parentElement;
  const keys = rows.map(([t0, z, target, frames = 20, blur = 0]) => {
    const c = target ? centre(boxIn(el(target), layer)) : { ...FOCUS };
    return { t0, z, c, d: F(frames), blur };
  }).sort((a, b) => a.t0 - b.t0);
  return function (t) {
    let z = 1, c = { ...FOCUS }, blur = 0;
    for (const k of keys) {
      if (t < k.t0) break;
      const p = span(t, k.t0, k.d), e = ease.inOutCubic(p);
      z = lerp(z, k.z, e);
      c = { x: lerp(c.x, k.c.x, e), y: lerp(c.y, k.c.y, e) };
      blur = p < 1 ? k.blur * Math.sin(Math.PI * p) : 0;
    }
    node.style.transformOrigin = "0 0";
    node.style.transform = "translate(" + (FOCUS.x - z * c.x).toFixed(2) + "px," + (FOCUS.y - z * c.y).toFixed(2) + "px) scale(" + z.toFixed(5) + ")";
    node.style.filter = blur > 0.05 ? "blur(" + blur.toFixed(2) + "px)" : "none";
  };
}
