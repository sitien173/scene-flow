// chatflow kit: the cut to the end card and the captions' visibility.
import { F, span, ease, lerp } from "./motion.js";
import { px, show } from "./text.js";

// P32 edge light: one lap of the pill border per EDGE_PERIOD seconds (estimated; SHOTS.md)
export const EDGE_PERIOD = 2.4;

// P33 and P32: the last shot blurs for 4 frames before the hard cut; on the dark card the pill blurs in and rises
// 2 frames after the cut over 10 frames, its edge light starts at 8 frames, and the slogan fades in at 14 frames
// over 8 frames
export function endCard(t, ec) {
  const canvas = document.getElementById("w-canvas");
  if (canvas) { const b = span(t, ec - F(4), F(4)); canvas.style.filter = b > 0 ? "blur(" + (16 * b).toFixed(2) + "px)" : "none"; }
  const pill = document.getElementById("ec-pill"), edge = document.getElementById("ec-edge"), slogan = document.getElementById("ec-slogan");
  if (pill) { const p = span(t, ec + F(2), F(10)), e = ease.outCubic(p); show(pill, p, "translateY(" + px(40 * (1 - e)) + ")", 14 * (1 - e)); }
  if (edge) {
    const dt = t - ec - F(8);
    edge.style.opacity = span(dt, 0, F(8)).toFixed(4);
    edge.style.setProperty("--a", (dt > 0 ? (360 * dt) / EDGE_PERIOD : 0).toFixed(2) + "deg");
  }
  if (slogan) show(slogan, span(t, ec + F(14), F(8)));
}

// captions sit out a kinetic shot, which carries its own words, and any shot marked data-captions="off"
export function captions(kara, shot, node) {
  if (!kara) return;
  kara.style.opacity = shot && (shot.kind === "kinetic" || (node && node.dataset.captions === "off")) ? "0" : "";
}
