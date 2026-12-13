// chatflow kit: the pointer. A cursor row walks a .cf-cursor to the centre of a target over a number of frames
// (P06, about 16) and presses there with a teal ring; rows on one cursor chain like camera rows. A cable row drags a
// wire from one port to another and snaps it home (P07); a drop row carries a file chip onto a target (P14).
import { F, span, ease, lerp } from "./motion.js";
import { boxIn, centre } from "./layout.js";
import { px, show } from "./text.js";

// rows: [[t0, targetSelector, frames, press]] for one cursor; its CSS place is where it starts
export function cursor(node, rows, el) {
  const layer = node.parentElement, home = boxIn(node, layer);
  const tip = { x: home.x, y: home.y };
  const ring = node.querySelector(".cf-ring");
  const keys = rows.map(([t0, target, frames = 16, press = 1]) => ({ t0, d: F(frames), press, to: centre(boxIn(el(target), layer)) }))
    .sort((a, b) => a.t0 - b.t0);
  return function (t) {
    let at = { ...tip }, s = 1, ringP = -1;
    for (const k of keys) {
      if (t < k.t0) break;
      const e = ease.inOutCubic(span(t, k.t0, k.d));
      at = { x: lerp(at.x, k.to.x, e), y: lerp(at.y, k.to.y, e) };
      const dt = t - k.t0 - k.d;
      if (k.press && dt >= 0) {
        s = dt < F(3) ? lerp(1, 0.85, dt / F(3)) : lerp(0.85, 1, span(dt, F(3), F(3)));
        ringP = span(dt, 0, F(10));
      }
    }
    show(node, 1, "translate(" + px(at.x - tip.x) + "," + px(at.y - tip.y) + ") scale(" + s.toFixed(4) + ")");
    if (ring) show(ring, ringP >= 0 && ringP < 1 ? 0.8 * (1 - ringP) : 0, "translate(-50%,-50%) scale(" + lerp(0.2, 1.6, ease.outCubic(Math.max(0, ringP))).toFixed(4) + ")");
  };
}

// the curve of a cable: a cubic with its handles along the main axis of travel
function curve(a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  if (Math.abs(dy) > Math.abs(dx)) return "M" + a.x.toFixed(1) + " " + a.y.toFixed(1) + " C" + a.x.toFixed(1) + " " + (a.y + dy / 2).toFixed(1) + " " + b.x.toFixed(1) + " " + (b.y - dy / 2).toFixed(1) + " " + b.x.toFixed(1) + " " + b.y.toFixed(1);
  return "M" + a.x.toFixed(1) + " " + a.y.toFixed(1) + " C" + (a.x + dx / 2).toFixed(1) + " " + a.y.toFixed(1) + " " + (b.x - dx / 2).toFixed(1) + " " + b.y.toFixed(1) + " " + b.x.toFixed(1) + " " + b.y.toFixed(1);
}

export const POINTER = {
  // P07 cable: the free end follows the drag for 24 frames to just short of the port, snaps home in 4 frames, and the
  // target's .cf-status dot turns to the accent. The path sits in an svg sized to the layer; a circle after it is the plug.
  cable(path, t, t0, fromSel, toSel) {
    if (!path.__cf) {
      const svg = path.ownerSVGElement, layer = svg.parentElement;
      path.__cf = { a: centre(boxIn(document.querySelector(fromSel), layer)), b: centre(boxIn(document.querySelector(toSel), layer)),
                    plug: path.nextElementSibling, status: document.querySelector(toSel).closest(".cf-node")?.querySelector(".cf-status") };
    }
    const { a, b, plug, status } = path.__cf, short = { x: lerp(a.x, b.x, 0.9), y: lerp(a.y, b.y, 0.9) };
    const drag = ease.inOutCubic(span(t, t0, F(24))), snap = ease.outCubic(span(t, t0 + F(24), F(4)));
    const end = snap > 0 ? { x: lerp(short.x, b.x, snap), y: lerp(short.y, b.y, snap) } : { x: lerp(a.x, short.x, drag), y: lerp(a.y, short.y, drag) };
    path.setAttribute("d", curve(a, end));
    path.style.visibility = t >= t0 ? "visible" : "hidden";
    if (plug) { plug.setAttribute("cx", end.x.toFixed(1)); plug.setAttribute("cy", end.y.toFixed(1)); plug.style.visibility = path.style.visibility; }
    if (status) status.classList.toggle("on", snap >= 1);
  },
  // P14 file drag and drop: the chip rides to the target's centre over 20 frames, tilting as it goes, then drops in
  // 4 frames, shrinking into the target
  drop(node, t, t0, toSel) {
    if (!node.__cf) {
      const layer = node.closest(".cf-cam") || node.parentElement;
      const a = centre(boxIn(node, layer)), b = centre(boxIn(document.querySelector(toSel), layer));
      node.__cf = { dx: b.x - a.x, dy: b.y - a.y };
    }
    const { dx, dy } = node.__cf, p = span(t, t0, F(20)), e = ease.inOutCubic(p), q = span(t, t0 + F(20), F(4));
    const s = lerp(1, 1.06, Math.sin(Math.PI * p)) * lerp(1, 0.6, q), r = -4 * Math.sin(Math.PI * p);
    show(node, 1 - q, "translate(" + px(dx * e) + "," + px(dy * e) + ") rotate(" + r.toFixed(2) + "deg) scale(" + s.toFixed(4) + ")");
  },
};
