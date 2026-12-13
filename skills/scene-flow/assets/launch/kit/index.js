// launch kit: mounts the stage and renders any time t. Every frame depends on t only.
// mount() reads the shot list build.py writes (cues.json scenes), the effects list in timeline.js (window.LK_FX), the
// end card start and the video end, and returns render(t). The kit holds no characters or objects: the laptop is the
// laptop-mockup model in the project's vignettes/, passed in as a factory.
import { W, H } from "./frame.js";
import { TALL, grid } from "./layout.js";
import { stage, place } from "./shots.js";
import { FX, endCard, captions } from "./fx.js";

export { W, H } from "./frame.js";
export * from "./motion.js";
export * from "./layout.js";

export function mount({ shots, ec, end, fxList = [], laptop, root = document.getElementById("root") }) {
  const el = (sel) => root.querySelector(sel);
  if (laptop) laptop(el("#lk-laptop"));
  const tilts = {};
  fxList.filter((row) => row[0] === "tilt").forEach((row) => { tilts[row[1].replace("#s-", "")] = row[2]; });
  const rows = fxList.filter((row) => row[0] !== "tilt").map(([name, sel, ...args]) => {
    if (!FX[name]) throw new Error("launch: unknown effect " + name);
    const node = el(sel);
    if (!node) throw new Error("launch: effect " + name + " has no element " + sel);
    return { fn: FX[name], node, args };
  });
  const st = stage({ shots, ec, end, tilts, el });
  const nodes = Array.from(new Set(st.all.map((s, i) => (s.kind === "end" ? null : el("#s-" + s.id))).filter(Boolean).concat([el("#lk-laptop")])));
  st.all.forEach((s) => { if (s.kind !== "end" && !el("#s-" + s.id)) throw new Error("launch: shot " + s.id + " needs an element #s-" + s.id); });
  // recap labels sit centred under the grid cells (layout.grid), placed once
  st.all.filter((s) => s.kind === "recap").forEach((s) => {
    const labels = Array.from(el("#s-" + s.id).querySelectorAll(".lk-label")), cells = grid(labels.length);
    labels.forEach((node, k) => {
      node.style.left = (cells[k].x + cells[k].w / 2).toFixed(2) + "px";
      node.style.top = cells[k].labelY.toFixed(2) + "px";
    });
  });
  const caps = TALL ? Array.from(root.querySelectorAll("#kara .kc")).map((node) => {
    const s = Number(node.dataset.start), e = s + Number(node.dataset.duration);
    return { node, s, e };
  }) : [];
  caps.forEach((c, k) => { c.last = k + 1 >= caps.length || caps[k + 1].s - c.e > 0.05; });

  function render(t) {
    const layers = st.layers(t);
    nodes.forEach((node) => place(node, layers.get(node)));
    rows.forEach((r) => r.fn(r.node, t, ...r.args));
    endCard(t, ec, end);
    captions(caps, t);
  }
  return { render, shots: st.all };
}
