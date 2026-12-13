// chatflow kit: diagrams. Wires are <path data-from data-to> in an svg sized to the layer; the kit draws each one
// as an elbow polyline from one node's facing edge to the other's (P09 lines, P27 connectors), then runs packets along
// them (P10), and can push focus onto one node while the rest dims (P11).
import { W, H } from "./frame.js";
import { F, span, ease, loop } from "./motion.js";
import { boxIn } from "./layout.js";

// an elbow from box a to box b: leave a's facing edge, turn once at the midpoint, enter b's facing edge
export function elbow(a, b) {
  const ax = a.x + a.w / 2, ay = a.y + a.h / 2, bx = b.x + b.w / 2, by = b.y + b.h / 2;
  const vertical = Math.abs(by - ay) - (a.h + b.h) / 2 > Math.abs(bx - ax) - (a.w + b.w) / 2;
  if (vertical) {
    const y1 = by > ay ? a.y + a.h : a.y, y2 = by > ay ? b.y : b.y + b.h, my = (y1 + y2) / 2;
    return [[ax, y1], [ax, my], [bx, my], [bx, y2]];
  }
  const x1 = bx > ax ? a.x + a.w : a.x, x2 = bx > ax ? b.x : b.x + b.w, mx = (x1 + x2) / 2;
  return [[x1, ay], [mx, ay], [mx, by], [x2, by]];
}
const d = (pts) => "M" + pts.map((q) => q[0].toFixed(1) + " " + q[1].toFixed(1)).join(" L");

// every wire of an svg, laid out once; each gets pathLength 1 so a draw is a dash offset from 1 to 0
function wires(svg) {
  if (!svg.__cf) {
    const layer = svg.parentElement;
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.__cf = Array.from(svg.querySelectorAll("path[data-from]")).map((path) => {
      const from = document.querySelector(path.dataset.from), to = document.querySelector(path.dataset.to);
      path.setAttribute("d", d(elbow(boxIn(from, layer), boxIn(to, layer))));
      path.setAttribute("pathLength", "1");
      const packet = path.cloneNode(false);
      packet.removeAttribute("data-from");
      packet.removeAttribute("data-to");
      packet.setAttribute("class", "cf-packet" + (path.classList.contains("cf-hot") ? " cf-hot" : ""));
      packet.style.visibility = "hidden";
      svg.appendChild(packet);
      return { path, packet, to };
    });
  }
  return svg.__cf;
}

export const DIAGRAM = {
  // P09 lines draw: each wire draws in 8 frames (estimated), the starts spread over 12 frames
  draw(svg, t, t0) {
    const list = wires(svg), n = list.length;
    list.forEach((w, k) => {
      const start = n > 1 ? (k * F(4)) / (n - 1) : 0, e = ease.outCubic(span(t, t0 + start, F(8)));
      w.path.style.strokeDasharray = "1 1";
      w.path.style.strokeDashoffset = (1 - e).toFixed(4);
      w.path.style.visibility = e > 0 ? "visible" : "hidden";
    });
  },
  // P10 packets: a short capsule runs along each wire toward its target, one lap per period seconds, wires offset
  packets(svg, t, t0, period = 1.2) {
    wires(svg).forEach((w, k) => {
      const ph = loop(t - t0 + k * 0.37, period);
      w.packet.style.strokeDasharray = "0.08 1";
      w.packet.style.strokeDashoffset = (0.08 - ph * 1.08).toFixed(4);
      w.packet.style.visibility = t >= t0 ? "visible" : "hidden";
      w.packet.style.opacity = span(t, t0, F(6)).toFixed(3);
    });
  },
  // P27 connectors: like draw, one wire every 4 frames, each drawing in 12; the node a wire reaches takes the accent
  // border (class on) as the line lands
  connect(svg, t, t0) {
    wires(svg).forEach((w, k) => {
      const e = ease.outCubic(span(t, t0 + k * F(4), F(12)));
      w.path.style.strokeDasharray = "1 1";
      w.path.style.strokeDashoffset = (1 - e).toFixed(4);
      w.path.style.visibility = e > 0 ? "visible" : "hidden";
      w.to.classList.toggle("on", e >= 1);
    });
  },
  // P11 focus: the other .cf-node siblings dim and blur over 20 frames while this node grows a little and glows
  focus(node, t, t0) {
    const e = ease.inOutCubic(span(t, t0, F(20)));
    Array.from(node.parentElement.querySelectorAll(".cf-node")).forEach((n) => {
      if (n === node) return;
      n.style.opacity = (1 - 0.65 * e).toFixed(4);
      n.style.filter = e > 0.01 ? "blur(" + (3 * e).toFixed(2) + "px)" : "none";
    });
    node.style.transform = "scale(" + (1 + 0.04 * e).toFixed(4) + ")";
    node.style.setProperty("--glow", e.toFixed(4));
    node.classList.toggle("cf-lit", e > 0);
  },
};
