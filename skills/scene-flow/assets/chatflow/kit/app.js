// chatflow kit: app effects. A composer that sends and drops to the bottom (P17), skeleton cells that resolve into
// check cards (P19), checklist rows (P20), a counter with a ring (P21), an auto-scrolling list (P22) and a panel
// stagger (P25).
import { H } from "./frame.js";
import { F, span, ease, lerp, pop } from "./motion.js";
import { boxIn } from "./layout.js";
import { px, show } from "./text.js";

const kids = (node, sel) => Array.from(node.querySelectorAll(":scope > " + sel));

export const APP = {
  // P17 send: the button presses, the typed line clears, the composer drops from its place in the middle of its parent
  // to the bottom, as far from the bottom edge as from the side, over 17 frames; the welcome fades and the user bubble
  // (.cf-user) blurs in above it
  send(node, t, t0) {
    const body = node.parentElement;
    if (!node.__cf) { const b = boxIn(body, body), n = boxIn(node, body); node.__cf = { drop: b.h - n.x - (n.y + n.h) }; }
    const e = ease.inOutCubic(span(t, t0, F(17)));
    node.style.transform = "translateY(" + px(node.__cf.drop * e) + ")";
    const btn = node.querySelector(".cf-send"), dt = t - t0;
    if (btn) btn.style.transform = "scale(" + (dt >= 0 && dt < F(6) ? lerp(0.88, 1, span(dt, F(2), F(4))) : 1).toFixed(4) + ")";
    node.querySelectorAll(".cf-typed").forEach((n) => { n.style.opacity = t >= t0 ? "0" : ""; });
    if (t >= t0) node.querySelectorAll(".cf-attach").forEach((n) => { n.style.opacity = "0"; n.style.visibility = "hidden"; });
    const ph = node.querySelector(".cf-ph");
    if (ph && t >= t0) ph.style.visibility = "visible";
    body.querySelectorAll(".cf-welcome").forEach((n) => show(n, 1 - span(t, t0, F(6))));
    body.querySelectorAll(".cf-user").forEach((n) => { const p = span(t, t0 + F(8), F(7)); show(n, p, "translateY(" + px(0.02 * H * (1 - ease.outCubic(p))) + ")", 12 * (1 - p)); });
  },
  // P19 skeleton to check cards: every .cf-cell shows its shimmering skeleton for 21 frames, then its card blurs in,
  // one every 7 frames, and the card's .cf-tick pops 4 frames later
  checks(node, t, t0) {
    kids(node, ".cf-cell").forEach((cell, k) => {
      const at = t0 + F(21) + k * F(7), p = span(t, at, F(6));
      const skel = cell.querySelector(".cf-skel"), card = cell.querySelector(".cf-card"), tick = cell.querySelector(".cf-tick");
      if (skel) { show(skel, t >= t0 ? 1 - p : 0); skel.style.backgroundPosition = (100 - 200 * ((t - t0) % 0.9) / 0.9).toFixed(1) + "% 0"; }
      if (card) show(card, p, "none", 10 * (1 - p));
      if (tick) show(tick, span(t, at + F(4), F(2)), "scale(" + pop(t - at - F(4)).toFixed(4) + ")");
    });
  },
  // P20 checklist: the rows wait dimmed; every 8 frames the next one lights and its .cf-tick pops
  checklist(node, t, t0) {
    kids(node, ".cf-row").forEach((row, k) => {
      const at = t0 + k * F(8), p = span(t, at, F(6));
      row.style.opacity = lerp(0.35, 1, p).toFixed(4);
      const tick = row.querySelector(".cf-tick");
      if (tick) show(tick, span(t, at + F(4), F(2)), "scale(" + pop(t - at - F(4)).toFixed(4) + ")");
    });
  },
  // P21 count-up: the number climbs from 'from' to 'to' over 28 frames, ease-out, in tabular figures, while the
  // .cf-arc ring fills; at the top the .cf-ok badge pops (7 frames)
  count(node, t, t0, to = 100, from = 26, suffix = "%") {
    const e = ease.outCubic(span(t, t0, F(28))), wrap = node.closest(".cf-meter") || node.parentElement;
    node.textContent = Math.round(lerp(from, to, e)) + suffix;
    const arc = wrap.querySelector(".cf-arc");
    if (arc) { arc.style.strokeDasharray = "1 1"; arc.style.strokeDashoffset = (1 - lerp(from / to, 1, e)).toFixed(4); }
    const ok = wrap.querySelector(".cf-ok"), dt = t - t0 - F(28);
    if (ok) show(ok, span(dt, 0, F(3)), "scale(" + lerp(0.4, 1, ease.outCubic(span(dt, 0, F(7)))).toFixed(4) + ")");
  },
  // P22 auto-scroll: the list's first child slides up to show its end, 17 frames, ease-in-out
  scroll(node, t, t0) {
    const list = node.firstElementChild;
    if (!node.__cf) node.__cf = Math.max(0, list.scrollHeight - node.clientHeight);
    list.style.transform = "translateY(" + px(-node.__cf * ease.inOutCubic(span(t, t0, F(17)))) + ")";
  },
  // P25 panel stagger: the children rise in with blur, their starts spread over 24 frames
  panels(node, t, t0) {
    const list = Array.from(node.children), n = list.length;
    list.forEach((c, k) => {
      const p = span(t, t0 + (n > 1 ? (k * F(24)) / (n - 1) : 0), F(10)), e = ease.outCubic(p);
      show(c, p, "translateY(" + px(0.025 * H * (1 - e)) + ")", 10 * (1 - e));
    });
  },
};
