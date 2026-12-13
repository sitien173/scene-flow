// chatflow kit: mounts the shots and renders any time t. Every frame depends on t only.
// mount() reads the shot list build.py writes (cues.json scenes), the effects list in timeline.js (window.CF_FX), the
// end card start and the video end, and returns render(t). Each frame: place the shot layers, reset what the seams
// touch, run every effect row, then let the running seam move its shared elements. The kit holds no characters or
// objects: every app, node and line is the project's markup in parts/scenes.part.
import { W, H } from "./frame.js";
import { boxIn } from "./layout.js";
import { stage, place } from "./shots.js";
import { ease, lerp } from "./motion.js";
import { TEXT } from "./text.js";
import { camera } from "./camera.js";
import { cursor, POINTER } from "./cursor.js";
import { DIAGRAM } from "./diagram.js";
import { APP } from "./app.js";
import { endCard, captions } from "./endcard.js";

export { W, H } from "./frame.js";
export * from "./motion.js";
export * from "./layout.js";

const FX = { ...TEXT, ...POINTER, ...DIAGRAM, ...APP };
const ORIGIN = { x: W / 2, y: H * 0.45 };   // theme.css .cf-shot transform-origin

export function mount({ shots, ec, end, fxList = [], root = document.getElementById("root") }) {
  const el = (sel) => {
    const node = root.querySelector(sel);
    if (!node) throw new Error("chatflow: no element " + sel);
    return node;
  };
  shots.forEach((s) => el("#s-" + s.id));
  const st = stage({ shots, el });
  const cams = st.nodes.map((node) => node.querySelector(":scope > .cf-cam"));

  // camera and cursor rows chain per element; every other row is one effect call. Cursors run before cables.
  const grouped = new Map(), rows = [], targets = new Set();
  fxList.forEach(([name, sel, ...args]) => {
    if (name === "cam" || name === "cursor") {
      const key = name + " " + sel;
      if (!grouped.has(key)) grouped.set(key, { name, node: el(sel), list: [] });
      grouped.get(key).list.push(args);
      return;
    }
    if (!FX[name]) throw new Error("chatflow: unknown effect " + name);
    const node = el(sel);
    targets.add(node);
    rows.push((t) => FX[name](node, t, ...args));
  });
  const chains = Array.from(grouped.values()).map((g) => { targets.add(g.node); return (g.name === "cam" ? camera : cursor)(g.node, g.list, el); });
  const order = chains.concat(rows);

  // morph: the elements each shot shares with the shot before it, by data-morph key, and the rest of its camera
  const morphs = st.nodes.map((node) => new Map(Array.from(node.querySelectorAll("[data-morph]")).map((n) => [n.dataset.morph, n])));
  const rest = cams.map((cam) => (cam ? Array.from(cam.children).filter((n) => !n.matches("[data-morph]") && !n.querySelector("[data-morph]")) : []));
  const kara = root.querySelector("#kara");

  function render(t) {
    const { out, i, p } = st.layers(t), s = shots[i];
    st.nodes.forEach((node, k) => place(node, out.get(node), cams[k]));
    morphs.forEach((m) => m.forEach((n) => { if (!targets.has(n)) { n.style.transform = ""; n.style.visibility = ""; } }));
    rest.forEach((list) => list.forEach((n) => { if (!targets.has(n)) n.style.opacity = ""; }));
    order.forEach((run) => run(t));
    if (p < 1) seam(s.in, i, p, out.get(st.nodes[i]));
    endCard(t, ec);
    root.classList.toggle("cf-dark", t >= ec || s.kind === "kinetic");   // watermarks turn light on the dark shots
    captions(kara, t < ec ? s : null, st.nodes[i]);
  }

  // the seams that need the page: shared elements, a clip out of an element, a circle out of a point
  function seam(kind, i, p, l) {
    const from = st.nodes[i - 1], to = st.nodes[i];
    if (kind === "morph") {   // P08: shared elements fly from their old place to their new one; the rest fades in
      const e = ease.inOutCubic(p);
      morphs[i].forEach((b, key) => {
        const a = morphs[i - 1].get(key);
        if (!a) return;
        const A = boxIn(a, root), B = boxIn(b, root);
        const dx = A.x + A.w / 2 - (B.x + B.w / 2), dy = A.y + A.h / 2 - (B.y + B.h / 2);   // centre to centre, one scale, so text keeps its shape
        b.style.transformOrigin = "50% 50%";
        b.style.transform = "translate(" + (dx * (1 - e)).toFixed(2) + "px," + (dy * (1 - e)).toFixed(2) + "px) scale(" + lerp(A.w / B.w, 1, e).toFixed(4) + ")";
        a.style.visibility = "hidden";
      });
      const f = ease.outCubic(Math.max(0, (p - 0.3) / 0.7));
      rest[i].forEach((n) => { n.style.opacity = (parseFloat(n.style.opacity || "1") * f).toFixed(4); });
    }
    if (kind === "zoom") {   // P12: the new shot's clip grows out of the old shot's .cf-zoom element while it scales up
      const z = from.querySelector(".cf-zoom"), e = ease.outCubic(p), sc = lerp(0.9, 1, e);
      const A = z ? boxIn(z, root) : { x: W / 2, y: H / 2, w: 0, h: 0 };
      const lx = (v, o) => o + (v - o) / sc;
      const x0 = lx(A.x, ORIGIN.x), y0 = lx(A.y, ORIGIN.y), x1 = lx(A.x + A.w, ORIGIN.x), y1 = lx(A.y + A.h, ORIGIN.y);
      const top = y0 * (1 - e), left = x0 * (1 - e), right = (W - x1) * (1 - e), bottom = (H - y1) * (1 - e);
      to.style.transform = "scale(" + sc.toFixed(5) + ")";
      to.style.clipPath = "inset(" + [top, right, bottom, left].map((v) => Math.max(0, v).toFixed(1) + "px").join(" ") + " round " + (28 * (1 - e)).toFixed(1) + "px)";
    }
    if (kind === "iris" && l) {   // P31: a circle grows from .cf-iris-at, or the frame centre
      const at = to.querySelector(".cf-iris-at"), c = at ? boxIn(at, root) : { x: W / 2, y: H / 2, w: 0, h: 0 };
      const cx = c.x + c.w / 2, cy = c.y + c.h / 2, r = Math.hypot(Math.max(cx, W - cx), Math.max(cy, H - cy)) * (l.iris || 0);
      to.style.clipPath = "circle(" + r.toFixed(1) + "px at " + cx.toFixed(1) + "px " + cy.toFixed(1) + "px)";
    }
  }

  render(0);   // lazy measurements (wires, cables, drops, the composer) read the layout as it stands at t = 0
  return { render, shots };
}
