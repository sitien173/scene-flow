// 2D overlays in the vignette's layer, measured on the reference (SPEC.md section 7, 1080 x 1920 px):
// callout pill with leader line and dot that tracks a 3D anchor, 2D card, big yellow text, label, X and check marks,
// and the diagonal sun sweep. Styles are in theme.css (.tv-*); every element with text has class tv-text.
import * as THREE from "three";
import { clamp01, ease, overshoot, progress, frames } from "./motion.js";
import { W, H } from "./frame.js";

// Safe zone for words: 9:16 is the area npm run check warns about with outside_safe_zone, x 120 to 888 and y 288 to
// 1248, with the right edge at 780 below y 840 where TikTok's action rail widens; 16:9 is the style.md safe area.
const SAFE = H > W ? { left: 120, right: 888, top: 288, bottom: 1248, step: 840, narrow: 780 }
  : { left: 160, right: 1760, top: 80, bottom: 900, step: Infinity, narrow: 1760 };
const ZONE = H > W ? [471, 840] : [80, 860];   // pills sit between these y, clear of the caption band above or the subtitles below
const PILL_H = 120;              // outer height at 62 px text (measured 87 px at 45 px, scaled by 62/45)
const MAX_W = SAFE.right - SAFE.left;
const p = new THREE.Vector3();

function el(parent, cls, html) {
  const node = document.createElement("div");
  node.className = cls;
  if (html !== undefined) node.textContent = html;
  parent.append(node);
  return node;
}
const show = (node, on) => { node.style.visibility = on ? "visible" : "hidden"; };
const textAt = (text, t) => (typeof text === "function" ? text(t) : text);
// Top left corner that keeps a w x h box inside SAFE, moving it no further than needed.
function fit(left, top, w, h) {
  const y = Math.min(SAFE.bottom - h, Math.max(SAFE.top, top));
  const right = y + h > SAFE.step ? SAFE.narrow : SAFE.right;
  return { x: Math.min(right - w, Math.max(SAFE.left, left)), y };
}

// Screen point of an anchor (Object3D or [x, y, z]) seen by camera.
export function screenOf(anchor, camera) {
  if (anchor && anchor.isObject3D) { anchor.updateWorldMatrix(true, false); anchor.getWorldPosition(p); } else p.set(...anchor);
  p.project(camera);
  return { x: (p.x + 1) / 2 * W, y: (1 - p.y) / 2 * H, behind: p.z > 1 };
}

export function createOverlay(layer) {
  const callouts = [];
  const others = [];

  // Callout pill: enters over 10 frames from 80 % scale with a fade, overshoots to 103.7 % at frame 6, settles by
  // frame 10; the leader line draws over frames 4-8, the dot lands at frame 8; holds `hold` seconds (default 1.5)
  // after the entry; fades out over 4 frames without scaling. One pill at a time: a later pill ends the one before.
  // place: { x, y } fixes the pill centre (clamped to the zone); otherwise the pill sits gap px above the anchor.
  function callout({ text, anchor, at = 0, hold = 1.5, gap = 230, place = null, dx = 0 }) {
    const pill = el(layer, "tv-pill tv-text", String(text).toUpperCase());
    const line = el(layer, "tv-line");
    const dot = el(layer, "tv-dot");
    [pill, line, dot].forEach(n => show(n, false));
    const item = { pill, line, dot, anchor, at, end: at + frames(10) + hold, gap, place, dx };
    callouts.push(item);
    callouts.sort((a, b) => a.at - b.at);
    return item;
  }

  function drawCallout(c, t, camera, end) {
    const f = (t - c.at) * 30;
    const out = clamp01((t - end) / frames(4));
    const on = f >= 0 && out < 1;
    [c.pill, c.line, c.dot].forEach(n => show(n, on));
    if (!on) return;
    const a = screenOf(c.anchor, camera);
    // measured while shown (a hidden layer reads 0); the CSS width is max-content, capped by maxWidth
    c.w = c.pill.offsetWidth || c.w;
    const width = Math.min(MAX_W, c.w || 400);
    const half = width / 2;
    let cx = c.place ? c.place.x : a.x + c.dx;
    let cy = c.place ? c.place.y : a.y - c.gap;
    cx = Math.min(SAFE.right - half, Math.max(SAFE.left + half, cx));
    cy = Math.min(ZONE[1] - PILL_H / 2, Math.max(ZONE[0] + PILL_H / 2, cy));
    const fade = 1 - out;
    const scale = 0.8 + 0.2 * overshoot(f / 10, { over: 0.185, at: 0.6 });
    Object.assign(c.pill.style, { left: cx - half + "px", top: cy - PILL_H / 2 + "px", maxWidth: MAX_W + "px",
      opacity: String(clamp01(f / 4) * fade), transform: "scale(" + scale.toFixed(4) + ")" });
    // the leader leaves the pill edge facing the dot
    const sy = a.y > cy + PILL_H / 2 ? cy + PILL_H / 2 : a.y < cy - PILL_H / 2 ? cy - PILL_H / 2 : cy;
    const sx = sy === cy ? (a.x > cx ? cx + half : cx - half) : Math.min(cx + half - 60, Math.max(cx - half + 60, a.x));
    const len = Math.hypot(a.x - sx, a.y - sy);
    const draw = clamp01((f - 4) / 4);
    Object.assign(c.line.style, { left: sx + "px", top: sy + "px", width: len * draw + "px", opacity: String(fade),
      transform: "rotate(" + Math.atan2(a.y - sy, a.x - sx) + "rad)" });
    const dotScale = clamp01((f - 8) / 2);
    Object.assign(c.dot.style, { left: a.x + "px", top: a.y + "px", opacity: String(fade * (dotScale > 0 ? 1 : 0)),
      transform: "translate(-50%, -50%) scale(" + dotScale + ")" });
  }

  // 2D card: slides in from the top left over 18 frames, ease-out, no overshoot; square corners; green header
  // (#2D884E, 140 px); drifts up 1 px every 3 frames; exits by shrinking into its anchor over 8 frames.
  // body may be a function of local time (for a counter, see fx.js counter). x defaults to the centred position;
  // the card is kept inside the safe zone.
  function card({ title, body = "", at = 0, hold = 2.5, anchor = null, x = null, y = 400, width = 620 }) {
    const node = el(layer, "tv-card");
    const head = el(node, "tv-card-h tv-text", String(title).toUpperCase());
    const text = el(node, "tv-card-b tv-text", "");
    show(node, false);
    const item = { kind: "card", node, head, text, body, at, end: at + frames(18) + hold, anchor, x, y, width };
    others.push(item);
    return item;
  }
  function drawCard(c, t, camera) {
    const f = (t - c.at) * 30;
    const out = clamp01((t - c.end) / frames(8));
    const on = f >= 0 && out < 1;
    show(c.node, on);
    if (!on) return;
    const slide = ease(f / 18, "out");
    const driftY = -Math.max(0, f - 18) / 3;
    const content = textAt(c.body, t);
    if (c.text.textContent !== content) c.text.textContent = content;
    c.node.style.width = c.width + "px";
    c.h = c.node.offsetHeight || c.h || 0;   // measured while shown, as the pill width
    const box = fit(c.x === null ? (W - c.width) / 2 : c.x, c.y, c.width, c.h);
    let origin = "0px 0px";
    if (c.anchor && camera) {
      const a = screenOf(c.anchor, camera);
      origin = (a.x - box.x) + "px " + (a.y - box.y) + "px";
    }
    Object.assign(c.node.style, { left: box.x + "px", top: box.y + "px", transformOrigin: origin,
      opacity: String(clamp01(f / 4)),
      transform: "translate(" + (-260 * (1 - slide)) + "px, " + (-260 * (1 - slide) + driftY) + "px) scale(" + (1 - out) + ")" });
  }

  // Big yellow text (#FCD53E, dark outline 7-10 px), at least 104 px / 800; pops in over 6 frames, cuts out.
  // text may be a function of local time.
  function bigText({ text, at = 0, hold = 1.5, x = W / 2, y = 640, size = 104 }) {
    return pushText("tv-big tv-text", { text, at, hold, x, y, size, popIn: true });
  }
  // Plain label (ink, 62 px / 800 by default), for numbers and short words; text may be a function of local time.
  function label({ text, at = 0, hold = 1.5, x = W / 2, y = 640, size = 62, color = null }) {
    return pushText("tv-label tv-text", { text, at, hold, x, y, size, color, popIn: false });
  }
  function pushText(cls, o) {
    const node = el(layer, cls, "");
    node.style.fontSize = o.size + "px";
    if (o.color) node.style.color = o.color;
    show(node, false);
    const item = { kind: "text", node, ...o, end: o.at + o.hold };
    others.push(item);
    return item;
  }
  function drawText(c, t) {
    const on = t >= c.at && t < c.end;
    show(c.node, on);
    if (!on) return;
    const content = String(textAt(c.text, t)).toUpperCase();
    if (c.node.textContent !== content) c.node.textContent = content;
    // the line wraps at the safe zone's width; the box, at its largest pop-in scale, stays inside the zone
    const k = c.popIn ? 1.04 : 1;
    c.node.style.maxWidth = ((c.y > SAFE.step ? SAFE.narrow : SAFE.right) - SAFE.left) / k + "px";
    c.w = c.node.offsetWidth || c.w || 0;
    c.h = c.node.offsetHeight || c.h || 0;
    const pad = c.size * 0.1;   // glyph ink and the text stroke reach past the line box
    const bw = c.w * k + 2 * pad, bh = c.h * k + 2 * pad;
    const box = fit(c.x - bw / 2, c.y - bh / 2, bw, bh);
    const s = c.popIn ? 0.8 + 0.2 * overshoot(progress(t, c.at, frames(6)), { over: 0.2, at: 0.6 }) : 1;
    Object.assign(c.node.style, { left: box.x + bw / 2 + "px", top: box.y + bh / 2 + "px",
      transform: "translate(-50%, -50%) scale(" + s.toFixed(4) + ")" });
  }

  // X mark (red, shrinks into place over 9 frames) or check mark (green, draws over 15 frames) at an anchor.
  function mark({ kind = "check", anchor, at = 0, hold = 1.2, size = 150 }) {
    const node = el(layer, "tv-mark tv-" + kind);
    const path = kind === "x" ? "M20 20 L80 80 M80 20 L20 80" : "M16 54 L40 78 L86 24";
    node.innerHTML = '<svg viewBox="0 0 100 100"><path class="tv-mark-ink" d="' + path + '"/><path class="tv-mark-fill" d="' + path + '"/></svg>';
    node.style.width = node.style.height = size + "px";
    show(node, false);
    const item = { kind: "mark", node, mark: kind, anchor, at, end: at + hold, paths: node.querySelectorAll("path") };
    others.push(item);
    return item;
  }
  function drawMark(c, t, camera) {
    const on = t >= c.at && t < c.end;
    show(c.node, on);
    if (!on) return;
    const a = screenOf(c.anchor, camera);
    let s = 1, drawn = 1;
    if (c.mark === "x") s = 1 + 0.6 * (1 - ease(progress(t, c.at, frames(9)), "out"));
    else drawn = ease(progress(t, c.at, frames(15)), "out");
    c.paths.forEach(path => { path.style.strokeDasharray = "200"; path.style.strokeDashoffset = String(200 * (1 - drawn)); });
    Object.assign(c.node.style, { left: a.x + "px", top: a.y + "px", transform: "translate(-50%, -50%) scale(" + s + ")" });
  }

  // Sun sweep: a diagonal yellow ray crosses the frame from top left to bottom right over 24 frames.
  function sweep({ at = 0, dur = frames(24) }) {
    const node = el(layer, "tv-sweep");
    show(node, false);
    const item = { kind: "sweep", node, at, end: at + dur };
    others.push(item);
    return item;
  }
  function drawSweep(c, t) {
    const on = t >= c.at && t < c.end;
    show(c.node, on);
    if (!on) return;
    const x = ease(progress(t, c.at, c.end - c.at), "inOut");
    c.node.style.transform = "translate(" + (-900 + 2100 * x) + "px, " + (-1000 + 2400 * x) + "px) rotate(-35deg)";
  }

  // Draw every overlay for local time t through camera; the stage calls this after update(t).
  function draw(t, camera) {
    callouts.forEach((c, i) => {
      const next = callouts[i + 1];
      drawCallout(c, t, camera, next ? Math.min(c.end, next.at - frames(4)) : c.end);
    });
    for (const c of others) {
      if (c.kind === "card") drawCard(c, t, camera);
      else if (c.kind === "text") drawText(c, t);
      else if (c.kind === "mark") drawMark(c, t, camera);
      else drawSweep(c, t);
    }
  }

  return { callout, card, bigText, label, mark, sweep, draw };
}
