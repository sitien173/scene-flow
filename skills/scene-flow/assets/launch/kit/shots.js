// launch kit: the camera and the seams. Each cues.json scene is a shot on one stage (build.py writes the list):
// a title on the ground, a screen close-up, the whole device, or the recap grid. A shot's "in" names the seam that
// opens it; layers() returns where every element sits at time t, so a frame depends on t only.
import { W, H } from "./frame.js";
import { closeup, device, endFrame, thumb, grid, zoomAbout, lerpRect, SCREEN, CORNERS } from "./layout.js";
import { F, span, ease, lerp, endPull } from "./motion.js";

// the ease of an element that moves from one place to another across a seam
const MOVE = { shrink: ease.inOutCubic, recap: ease.inOutCubic, fade: ease.inOutCubic, whip: ease.inOutCubic };

// seams: what an element that only the outgoing shot shows (exit) or only the incoming shot shows (entry) does at
// progress p of the seam. Times are the measured frame counts in build.py LAUNCH_IN.
const SEAMS = {
  // P21 dissolve
  fade: { exit: (l, p) => ({ ...l, op: l.op * (1 - p) }), entry: (l, p) => ({ ...l, op: l.op * p }) },
  // P08 the screen rises from below on an expo ease-out over the title, which fades under it
  rise: {
    exit: (l, p) => ({ ...l, op: l.op * (1 - ease.outCubic(p)) }),
    entry: (l, p) => ({ ...l, r: { ...l.r, y: l.r.y + H * 0.85 * (1 - ease.outExpo(p)) } }),
  },
  // P23 and P10 push: the camera flies through the old shot into the new one; the new one resolves from a blur
  push: {
    exit: (l, p) => { const q = ease.inCubic(Math.min(1, p / 0.55)); return { ...l, r: zoomAbout(l.r, W / 2, H * 0.45, 1 + 0.8 * q), blur: 16 * q, op: l.op * (1 - q) }; },
    entry: (l, p) => { const e = ease.outExpo(p); return { ...l, r: zoomAbout(l.r, W / 2, H * 0.45, 0.6 + 0.4 * e), blur: 12 * (1 - e), op: l.op * Math.min(1, p / 0.35) }; },
  },
  // P09 pull: the camera backs out of the old shot; the new one arrives from close
  pull: {
    exit: (l, p) => { const q = ease.inCubic(Math.min(1, p / 0.55)); return { ...l, r: zoomAbout(l.r, W / 2, H * 0.45, 1 - 0.3 * q), blur: 10 * q, op: l.op * (1 - q) }; },
    entry: (l, p) => { const e = ease.outExpo(p); return { ...l, r: zoomAbout(l.r, W / 2, H * 0.45, 1.4 - 0.4 * e), blur: 10 * (1 - e), op: l.op * Math.min(1, p / 0.35) }; },
  },
  // P26 whip: both shots travel sideways under a heavy blur that peaks mid-move
  whip: {
    exit: (l, p) => ({ ...l, r: { ...l.r, x: l.r.x - 1.1 * W * ease.inOutCubic(p) }, blur: 28 * Math.sin(Math.PI * p) }),
    entry: (l, p) => ({ ...l, r: { ...l.r, x: l.r.x + 1.1 * W * (1 - ease.inOutCubic(p)) }, blur: 28 * Math.sin(Math.PI * p) }),
  },
  // P18 shrink: the new screen is already underneath; the old one moves to its corner (shared element)
  shrink: { exit: (l) => l, entry: (l) => l },
  // P19 recap: the screens move into the grid (shared elements); the labels fade in once they land
  recap: { exit: (l) => l, entry: (l, p) => ({ ...l, op: l.op * span(p, 0.6, 0.4) }) },
  // P27 end pull: the laptop fades in over 6 frames as the camera starts backing out
  end: { exit: (l, p) => ({ ...l, op: l.op * (1 - p) }), entry: (l, p, dt) => ({ ...l, op: l.op * span(dt, 0, F(6)) }) },
  cut: { exit: (l) => ({ ...l, op: 0 }), entry: (l) => l },
};

export function stage({ shots, ec, end, tilts, el }) {
  // the end card is the last shot: the device pull on the last screen
  const all = shots.concat([{ id: "ec", kind: "end", in: "end", t: ec, dur: F(40), end }]);
  const screenOf = (i) => (all[i] && (all[i].kind === "screen" || all[i].kind === "device") ? el("#s-" + all[i].id) : null);
  const laptop = el("#lk-laptop");

  // the screens that sit in the corners during shot i: one per shrink seam since the chain began
  function chain(i) {
    const out = [];
    for (let j = i; j > 0 && all[j].in === "shrink"; j--) out.unshift(j - 1);
    if (out.length > CORNERS) throw new Error("launch: more than " + CORNERS + " shrink seams in a row at " + all[i].id);
    return out;
  }
  function tilt(id, t) {
    const t0 = tilts[id];
    if (t0 === undefined) return 0;
    return -22 * (1 - ease.outCubic(span(t, t0, 1.6)));   // P25: about 1.6 s along the bezel into the front view
  }

  // where everything sits once shot i has settled
  function settled(i, t) {
    const s = all[i], out = new Map();
    const put = (node, l) => node && out.set(node, { r: { x: 0, y: 0, s: 1 }, op: 1, blur: 0, ry: 0, z: 2, frame: false, ...l });
    if (s.kind === "title") put(el("#s-" + s.id), { frame: true, z: 1 });
    if (s.kind === "screen") {
      put(screenOf(i), { r: closeup(), z: 3 });
      chain(i).forEach((j, k) => put(screenOf(j), { r: thumb(k), z: 6 + k }));
    }
    if (s.kind === "device") {
      const r = device(), ry = tilt(s.id, t);
      put(laptop, { r, ry, z: 2 });
      put(screenOf(i), { r, ry, z: 3 });
    }
    if (s.kind === "recap") {
      const members = chain(i - 1).concat([i - 1]), cells = grid(members.length);
      members.forEach((j, k) => put(screenOf(j), { r: cells[k], z: 6 + k }));
      put(el("#s-" + s.id), { frame: true, z: 12 });
    }
    if (s.kind === "end") {
      let j = i - 1;
      while (j >= 0 && !screenOf(j)) j--;
      const p = endPull(t - s.t), r = lerpRect(closeup(), endFrame(), p);
      put(laptop, { r, z: 2 });
      put(screenOf(j), { r, z: 3 });
    }
    return out;
  }

  function layers(t) {
    let i = 0;
    while (i + 1 < all.length && t >= all[i + 1].t) i++;
    const s = all[i], p = span(t, s.t, s.dur), now = settled(i, t);
    if (i === 0 || p >= 1 || s.in === "cut") return now;
    const before = settled(i - 1, s.t), seam = SEAMS[s.in] || SEAMS.cut, move = MOVE[s.in] || ease.outExpo;
    const out = new Map();
    for (const [node, b] of now) {
      const a = before.get(node);
      if (a) {
        const q = s.in === "end" ? 1 : move(p);
        out.set(node, { ...b, r: lerpRect(a.r, b.r, q), op: lerp(a.op, b.op, q), blur: lerp(a.blur, b.blur, q), z: Math.max(a.z, b.z) });
      } else out.set(node, seam.entry(b, p, t - s.t));
    }
    for (const [node, a] of before) if (!now.has(node)) out.set(node, { ...seam.exit(a, p, t - s.t), z: a.z + 4 });
    if (s.in === "shrink") {   // the screen that shrinks stays above the one it reveals
      const leaving = screenOf(i - 1), l = out.get(leaving);
      if (l) out.set(leaving, { ...l, z: 10 });
    }
    return out;
  }

  return { all, layers, screenOf };
}

// the element's place: a frame layer is W x H, a screen or the laptop is SCREEN-sized; both scale from the top left
export function place(node, l) {
  if (!l) { node.style.visibility = "hidden"; node.style.opacity = "0"; return; }
  let tf = "translate(" + l.r.x.toFixed(2) + "px," + l.r.y.toFixed(2) + "px) scale(" + l.r.s.toFixed(5) + ")";
  if (l.ry) tf += " translate(" + SCREEN.w / 2 + "px," + SCREEN.h / 2 + "px) perspective(3000px) rotateY(" + l.ry.toFixed(3) + "deg) translate(" + -SCREEN.w / 2 + "px," + -SCREEN.h / 2 + "px)";
  node.style.transform = tf;
  node.style.opacity = String(Math.max(0, Math.min(1, l.op)).toFixed(4));
  node.style.visibility = l.op > 0.001 ? "visible" : "hidden";
  node.style.filter = l.blur > 0.05 ? "blur(" + l.blur.toFixed(2) + "px)" : "none";
  node.style.zIndex = String(l.z);
}
