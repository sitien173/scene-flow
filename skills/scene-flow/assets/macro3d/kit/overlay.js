// 2D overlays in the vignette's layer, measured on the reference (research SHOTS.md sections 5 and 7): the title card
// with a glowing wipe edge (P08), the label with a leader line, and the magnifier callout (P18) with its type-on
// counter whose decimals shrink (P19) and its scan band (P20). Styles are in theme.css (.mv-*); every element with
// text has class mv-text. The stage draws the magnified picture inside the lens from lens(t, camera).
import * as THREE from "three";
import { clamp01, ease, progress, frames } from "./motion.js";
import { W, H } from "./frame.js";

// Safe zone for words: 9:16 is x 120 to 888 and y 288 to the top of the caption box, with the right edge at 780 below
// y 840 where TikTok's action rail widens; 16:9 is the style.md safe area above the subtitle line.
const TALL = H > W;
export const SAFE = TALL ? { left: 120, right: 888, top: 288, bottom: 1150, step: 840, narrow: 780 }
  : { left: 160, right: 1760, top: 80, bottom: 900, step: Infinity, narrow: 1760 };
const WIPE_IN = frames(10), WIPE_OUT = frames(8);
const p = new THREE.Vector3();

function el(parent, cls, text) {
  const node = document.createElement("div");
  node.className = cls;
  if (text !== undefined) node.textContent = text;
  parent.append(node);
  return node;
}
const show = (node, on) => { node.style.visibility = on ? "visible" : "hidden"; };
const textAt = (text, t) => String(typeof text === "function" ? text(t) : text);
// Top left corner that keeps a w x h box inside SAFE, moving it no further than needed.
export function fit(left, top, w, h) {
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

// Wipe state of a card: reveal fraction and the glowing edge position, 10 frames in left to right, 8 out right to left.
function wipe(t, at, end) {
  if (t < at || t >= end + WIPE_OUT) return null;
  if (t < at + WIPE_IN) { const x = ease(progress(t, at, WIPE_IN), "out"); return { shown: x, edge: x, moving: true }; }
  if (t < end) return { shown: 1, edge: 1, moving: false };
  const x = 1 - ease(progress(t, end, WIPE_OUT), "in");
  return { shown: x, edge: x, moving: true };
}

export function createOverlay(layer) {
  const items = [];

  // P08 title card: a dark panel with the keyword in capitals and an optional line under it, attached to a 3D anchor
  // (dx, dy: the panel centre's offset from the anchor in px) or placed at x, y (panel centre). It wipes in left to
  // right with a glowing edge, holds, and wipes out right to left. size: the keyword size, shrunk to fit the width.
  function title({ text, sub = "", anchor = null, dx = 0, dy = -260, x = W / 2, y = TALL ? 700 : 300, at = 0, hold = 2,
    size = TALL ? 150 : 140 }) {
    const node = el(layer, "mv-card");
    const key = el(node, "mv-card-key mv-text", String(text).toUpperCase());
    const line = sub ? el(node, "mv-card-sub mv-text", sub) : null;
    const edge = el(layer, "mv-edge");
    [node, edge].forEach(n => show(n, false));
    const item = { kind: "card", node, key, line, edge, anchor, dx, dy, x, y, at, end: at + WIPE_IN + hold, size };
    items.push(item);
    return item;
  }
  // A label: the same panel and wipe at the 62 px key-label size, with a leader line drawn to the anchor over 13 frames.
  function label({ text, anchor = null, dx = 0, dy = -220, x = W / 2, y = TALL ? 700 : 300, at = 0, hold = 1.6, size = 62, leader = true }) {
    const item = title({ text, anchor, dx, dy, x, y, at, hold, size });
    item.node.classList.add("mv-label");
    if (leader && anchor) {
      item.line2 = el(layer, "mv-leader");
      item.dot = el(layer, "mv-dot");
      show(item.line2, false); show(item.dot, false);
    }
    return item;
  }
  function drawCard(c, t, camera) {
    const w = wipe(t, c.at, c.end);
    [c.node, c.edge, c.line2, c.dot].forEach(n => n && show(n, !!w));
    if (!w) return;
    c.key.style.fontSize = c.size + "px";
    const max = (TALL ? SAFE.right : SAFE.right) - SAFE.left;
    c.node.style.maxWidth = max + "px";
    // shrink the keyword until the card fits the safe width, never below the floor of its kind (104 or 62 px)
    const floor = c.size >= 104 ? 104 : c.size;
    for (let s = c.size; s >= floor; s -= 4) {
      c.key.style.fontSize = s + "px";
      if (c.key.scrollWidth <= max - 64 || s - 4 < floor) break;
    }
    const cw = c.node.offsetWidth || c.cw || 0, ch = c.node.offsetHeight || c.ch || 0;
    c.cw = cw; c.ch = ch;
    const a = c.anchor && camera ? screenOf(c.anchor, camera) : null;
    const cx = a ? a.x + c.dx : c.x, cy = a ? a.y + c.dy : c.y;
    const box = fit(cx - cw / 2, cy - ch / 2, cw, ch);
    Object.assign(c.node.style, { left: box.x + "px", top: box.y + "px",
      clipPath: "inset(0 " + ((1 - w.shown) * 100).toFixed(2) + "% 0 0)" });
    Object.assign(c.edge.style, { left: box.x + cw * w.edge + "px", top: box.y + "px", height: ch + "px",
      opacity: w.moving ? "1" : "0" });
    if (c.line2 && a) {
      // the leader leaves the panel's bottom or top edge toward the anchor and draws over 13 frames after the wipe
      const sx = Math.min(box.x + cw - 24, Math.max(box.x + 24, a.x));
      const sy = a.y > box.y + ch ? box.y + ch : box.y;
      const len = Math.hypot(a.x - sx, a.y - sy);
      const d = t < c.end ? ease(progress(t, c.at + WIPE_IN, frames(13)), "out") : w.shown;
      Object.assign(c.line2.style, { left: sx + "px", top: sy + "px", width: len * d + "px",
        transform: "rotate(" + Math.atan2(a.y - sy, a.x - sx) + "rad)" });
      Object.assign(c.dot.style, { left: a.x + "px", top: a.y + "px", opacity: d >= 1 ? "1" : "0" });
    }
  }

  // P18 magnifier callout. A glass lens pops out of the anchor over 6 frames to its place (lens: { x, y, r } in px,
  // default above the anchor in 9:16 and beside it in 16:9); the leader line draws over 13 frames; the counter fades
  // in over 7 frames and types about 3 frames per character, its decimals shrinking (P19, never below 62 px); the unit
  // pops in over 5 frames. Exit: the lens flashes for 4 frames and collapses into the anchor over 6 frames.
  // value: text or a function of local time; zoom: magnification of the picture under the anchor; camera: an optional
  // second camera whose view fills the lens instead; scan: { at, dur = 34 frames } runs the green scan band (P20) inside the lens, at in local time.
  function magnifier({ anchor, at = 0, hold = 3, value = "", unit = "", lens = null, zoom = 3, camera = null, scan = null,
    digits = TALL ? 126 : 112 }) {
    const ring = el(layer, "mv-lens");
    const line = el(layer, "mv-leader");
    const dot = el(layer, "mv-dot");
    const count = el(layer, "mv-count mv-text");
    const unitNode = unit ? el(layer, "mv-unit mv-text", unit) : null;
    [ring, line, dot, count, unitNode].forEach(n => n && show(n, false));
    const item = { kind: "lens", ring, line, dot, count, unitNode, anchor, at, end: at + frames(6) + hold, value, lens, zoom,
      camera, scan, digits, typed: "" };
    items.push(item);
    return item;
  }
  function lensGeometry(c, a) {
    if (c.lens) return { ...c.lens };
    if (TALL) {
      const r = 290;
      return { x: Math.min(SAFE.right - r, Math.max(SAFE.left + r, a.x)), y: SAFE.top + r + 12, r };
    }
    const r = 320;
    const left = a.x > W / 2;
    return { x: left ? SAFE.left + r + 40 : SAFE.right - r - 40, y: SAFE.top + r + 20, r };
  }
  // the digits of value as spans: the whole part at full size, each decimal smaller down to the 62 px floor
  function setDigits(c, text) {
    if (c.typed === text) return;
    c.typed = text;
    c.count.textContent = "";
    const comma = text.indexOf(",");
    const decimals = comma < 0 ? 0 : text.length - comma - 1;
    [...text].forEach((ch, i) => {
      const s = document.createElement("span");
      s.textContent = ch;
      const k = comma < 0 || i <= comma ? 0 : (i - comma) / Math.max(1, decimals);
      s.style.fontSize = Math.max(62, Math.round(c.digits - (c.digits - 62) * k)) + "px";
      c.count.append(s);
    });
  }
  function lensState(c, t, camera) {
    const f = (t - c.at) * 30;
    const out = (t - c.end) * 30;
    if (f < 0 || out >= 10) return null;
    const a = screenOf(c.anchor, camera);
    const g = lensGeometry(c, a);
    const grow = ease(clamp01(f / 6), "out");
    const collapse = out <= 4 ? 1 : 1 - ease(clamp01((out - 4) / 6), "in");
    const k = Math.min(grow, collapse);
    return { a, g, x: a.x + (g.x - a.x) * k, y: a.y + (g.y - a.y) * k, r: g.r * k, f, out,
      flash: out >= 0 && out < 4 ? 1 - out / 4 : 0 };
  }
  function drawLens(c, t, camera) {
    const s = lensState(c, t, camera);
    const on = !!s;
    show(c.ring, on);
    const parts = on && s.out < 0;
    [c.line, c.dot].forEach(n => show(n, parts && s.f >= 6));
    show(c.count, parts && s.f >= 19);
    if (c.unitNode) show(c.unitNode, false);
    if (!on) return;
    Object.assign(c.ring.style, { left: s.x - s.r + "px", top: s.y - s.r + "px", width: 2 * s.r + "px", height: 2 * s.r + "px",
      boxShadow: s.flash ? "0 0 " + (40 * s.flash).toFixed(1) + "px rgba(255,255,255," + s.flash.toFixed(3) + ")" : "" });
    if (!parts) return;
    // leader: from the lens bottom toward the anchor
    const ang = Math.atan2(s.a.y - s.g.y, s.a.x - s.g.x);
    const sx = s.g.x + Math.cos(ang) * s.g.r, sy = s.g.y + Math.sin(ang) * s.g.r;
    const len = Math.max(0, Math.hypot(s.a.x - sx, s.a.y - sy));
    const d = ease(clamp01((s.f - 6) / 13), "out");
    Object.assign(c.line.style, { left: sx + "px", top: sy + "px", width: len * d + "px", transform: "rotate(" + Math.atan2(s.a.y - sy, s.a.x - sx) + "rad)" });
    Object.assign(c.dot.style, { left: s.a.x + "px", top: s.a.y + "px", opacity: d >= 1 ? "1" : "0" });
    if (s.f < 19) return;
    const full = textAt(c.value, t);
    const n = Math.min(full.length, 1 + Math.floor((s.f - 19) / 3));
    setDigits(c, full.slice(0, n));
    const cw = c.count.offsetWidth || c.cw || 0, ch = c.count.offsetHeight || c.ch || 0;
    c.cw = cw; c.ch = ch;
    // 9:16: under the lens; 16:9: beside the anchor, on the side away from the lens
    const cx = TALL ? W / 2 : (s.g.x < s.a.x ? s.a.x + 60 + cw / 2 : s.a.x - 60 - cw / 2);
    const cy = TALL ? s.g.y + s.g.r + 40 + ch / 2 : s.a.y - ch / 2;
    const box = fit(cx - cw / 2, cy - ch / 2, cw, ch);
    Object.assign(c.count.style, { left: box.x + "px", top: box.y + "px", opacity: String(clamp01((s.f - 19) / 7)) });
    if (!c.unitNode) return;
    const typedAt = 19 + 3 * (full.length - 1);
    if (s.f < typedAt + 2) return;
    show(c.unitNode, true);
    const uw = c.unitNode.offsetWidth || c.uw || 0, uh = c.unitNode.offsetHeight || c.uh || 0;
    c.uw = uw; c.uh = uh;
    const ub = fit(box.x + cw / 2 - uw / 2, box.y + ch + 8, uw, uh);
    const sc = 0.6 + 0.4 * ease(clamp01((s.f - typedAt - 2) / 5), "out");
    Object.assign(c.unitNode.style, { left: ub.x + "px", top: ub.y + "px", transform: "scale(" + sc.toFixed(3) + ")" });
  }

  // Draw every overlay for local time t through camera; the stage calls this after update(t).
  function draw(t, camera) {
    for (const c of items) {
      if (c.kind === "card") drawCard(c, t, camera);
      else drawLens(c, t, camera);
    }
  }

  // The lens the stage composites at local time t: { center, radius, source, zoom, flash, scan, camera } in px, or null.
  function lens(t, camera) {
    const c = items.find(i => i.kind === "lens" && lensState(i, t, camera));
    if (!c) return null;
    const s = lensState(c, t, camera);
    const scan = c.scan ? progress(t, c.scan.at, c.scan.dur ?? frames(34)) : 0;
    return { x: s.x, y: s.y, r: s.r, sx: s.a.x, sy: s.a.y, zoom: c.zoom, flash: s.flash, camera: c.camera,
      scan: scan > 0 && scan < 1 ? scan : -1 };
  }

  return { title, label, magnifier, draw, lens };
}
