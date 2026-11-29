// chatflow kit: the shot layers and the seams. Each cues.json scene is a shot (build.py writes the list): a full-frame
// layer #s-<id> holding a camera wrapper .cf-cam. A light shot is transparent over the page ground; a kinetic shot is
// its own dark panel. A shot's "in" names the seam that opens it; layers() returns every layer's state at time t.
import { W, H } from "./frame.js";
import { F, span, ease, lerp } from "./motion.js";

const still = () => ({ x: 0, y: 0, s: 1, op: 1, blur: 0, gray: 0, z: 2, clip: "", ground: false, inner: 1 });

// seams: what the outgoing shot (exit) and the incoming shot (entry) do at progress p. Frame counts are in build.py
// CHATFLOW_IN; the measured pattern each one reproduces is named (research SHOTS.md).
export const SEAMS = {
  // P02 fade: a plain crossfade
  fade: { exit: (l, p) => ({ ...l, op: 1 - p }), entry: (l, p) => ({ ...l, op: p, z: 3 }) },
  // P01 slide: the new shot slides in from the right, sharp by the end, over the old one fading out
  slide: {
    exit: (l, p) => ({ ...l, op: 1 - p }),
    entry: (l, p) => { const e = ease.outCubic(p); return { ...l, x: 0.3 * W * (1 - e), blur: 12 * (1 - e), op: Math.min(1, p / 0.4), z: 3 }; },
  },
  // P03 exit over the first 6 frames, then P05 rise-in with blur
  rise: {
    exit: (l, p) => { const q = span(p, 0, 0.6); return { ...l, y: -0.04 * H * ease.inCubic(q), op: 1 - q, blur: 6 * q }; },
    entry: (l, p) => { const e = ease.outCubic(p); return { ...l, y: 0.06 * H * (1 - e), blur: 10 * (1 - e), op: span(p, 0.15, 0.5), z: 3 }; },
  },
  // P08 morph: the old shot greys and fades; shared elements (data-morph) fly to their new places (index.js)
  morph: {
    exit: (l, p) => ({ ...l, op: 1 - ease.outCubic(p), gray: p }),
    entry: (l) => ({ ...l, z: 3 }),
  },
  // P12 container-expand: the new shot opens out of an element of the old one (.cf-zoom), on the page ground (index.js)
  zoom: { exit: (l) => l, entry: (l, p) => ({ ...l, ground: true, inner: span(p, 0.3, 0.7), z: 3 }) },
  // P16 push: the camera flies into the old shot, which blurs and fades; the new one arrives from further back
  push: {
    exit: (l, p) => { const q = ease.inCubic(p); return { ...l, s: 1 + 0.5 * q, blur: 14 * q, op: 1 - q, z: 3 }; },
    entry: (l, p) => { const e = ease.outCubic(p); return { ...l, s: 0.8 + 0.2 * e, blur: 8 * (1 - e), op: span(p, 0.15, 0.45) }; },
  },
  // P16 pull: the camera backs out of the old shot; the new one arrives from close
  pull: {
    exit: (l, p) => { const q = ease.inCubic(p); return { ...l, s: 1 - 0.25 * q, blur: 10 * q, op: 1 - q, z: 3 }; },
    entry: (l, p) => { const e = ease.outCubic(p); return { ...l, s: 1.3 - 0.3 * e, blur: 8 * (1 - e), op: span(p, 0.15, 0.45) }; },
  },
  // P23 whip: both shots travel one frame width left under a blur that peaks mid-move
  whip: {
    exit: (l, p) => ({ ...l, x: -W * ease.inOutCubic(p), blur: 24 * Math.sin(Math.PI * p) }),
    entry: (l, p) => ({ ...l, x: W * (1 - ease.inOutCubic(p)), blur: 24 * Math.sin(Math.PI * p), z: 3 }),
  },
  // P24 pan and push: the same sideways travel, slower, with a light blur and a slight push into the new shot
  pan: {
    exit: (l, p) => { const e = ease.inOutCubic(p); return { ...l, x: -W * e, s: 1 + 0.06 * e, blur: 6 * Math.sin(Math.PI * p) }; },
    entry: (l, p) => { const e = ease.inOutCubic(p); return { ...l, x: W * (1 - e), s: 0.94 + 0.06 * e, blur: 6 * Math.sin(Math.PI * p), z: 3 }; },
  },
  // P28 wipe: the old shot drifts half a frame left and blurs; the dark panel slides over it from the right with a
  // soft leading edge (theme.css .cf-kinetic::before)
  wipe: {
    exit: (l, p) => ({ ...l, x: -0.5 * W * ease.inCubic(p), blur: 16 * p }),
    entry: (l, p) => ({ ...l, x: 1.15 * W * (1 - ease.outCubic(p)), z: 3 }),
  },
  // P31 iris: the new shot opens in a circle from a dot on a sine ease in and out, measured radius per frame (index.js sets the centre)
  iris: { exit: (l) => l, entry: (l, p) => ({ ...l, ground: true, iris: ease.inOutSine(p), z: 3 }) },
  cut: { exit: (l) => ({ ...l, op: 0 }), entry: (l) => l },
};

export function stage({ shots, el }) {
  const nodes = shots.map((s) => el("#s-" + s.id));
  // which shot is on at time t, and how far its seam has run
  function at(t) {
    let i = 0;
    while (i + 1 < shots.length && t >= shots[i + 1].t) i++;
    return { i, p: i === 0 ? 1 : span(t, shots[i].t, shots[i].dur) };
  }
  function layers(t) {
    const { i, p } = at(t), out = new Map();
    const s = shots[i];
    if (p >= 1 || s.in === "cut") { out.set(nodes[i], still()); return { out, i, p: 1 }; }
    const seam = SEAMS[s.in] || SEAMS.cut;
    out.set(nodes[i - 1], seam.exit(still(), p));
    out.set(nodes[i], seam.entry(still(), p));
    return { out, i, p };
  }
  return { nodes, layers, at };
}

// a layer's place: translate and scale about its transform origin (theme.css .cf-shot), plus blur, grey and clip
export function place(node, l, cam) {
  if (!l) { node.style.visibility = "hidden"; node.style.opacity = "0"; return; }
  node.style.transform = "translate(" + l.x.toFixed(2) + "px," + l.y.toFixed(2) + "px) scale(" + l.s.toFixed(5) + ")";
  node.style.opacity = String(Math.max(0, Math.min(1, l.op)).toFixed(4));
  node.style.visibility = l.op > 0.001 ? "visible" : "hidden";
  const f = (l.blur > 0.05 ? "blur(" + l.blur.toFixed(2) + "px) " : "") + (l.gray > 0.001 ? "grayscale(" + l.gray.toFixed(3) + ")" : "");
  node.style.filter = f.trim() || "none";
  node.style.clipPath = l.clip || "none";
  node.style.zIndex = String(l.z);
  node.classList.toggle("cf-ground", l.ground);
  if (cam) cam.style.opacity = String(lerp(0, 1, l.inner).toFixed(4));
}
