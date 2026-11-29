// chatflow kit: text and element effects. timeline.js lists every effect in window.CF_FX as
// [effect, selector, start, ...params]; index.js calls each one every frame with the seek time, and each one sets its
// element's whole state for that time, so seeks in any order give the same frame.
import { W, H } from "./frame.js";
import { F, span, ease, lerp, pop, loop } from "./motion.js";

export const px = (v) => v.toFixed(2) + "px";
export function show(node, op, transform, blur = 0) {
  node.style.opacity = String(Math.max(0, Math.min(1, op)).toFixed(4));
  node.style.visibility = op > 0.001 ? "visible" : "hidden";
  if (transform !== undefined) node.style.transform = transform;
  node.style.filter = blur > 0.05 ? "blur(" + blur.toFixed(2) + "px)" : "none";
}

// wrap every character (or every word) of an element in a span, once, keeping the element's own markup and colours
function split(node, unit, cls) {
  const key = "__cf_" + unit;
  if (node[key]) return node[key];
  const out = [], walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT), texts = [];
  while (walker.nextNode()) texts.push(walker.currentNode);
  texts.forEach((tn) => {
    const frag = document.createDocumentFragment();
    tn.textContent.split(/(\s+)/).filter((s) => s.length).forEach((part) => {
      if (/^\s+$/.test(part) && unit === "word") { frag.appendChild(document.createTextNode(part)); return; }
      // characters sit inside a .cf-wd word box, so a typed line breaks only between words
      // and a space is a character of its own, typed in turn
      const wd = unit === "char" && !/^\s+$/.test(part), box = wd ? frag.appendChild(document.createElement("span")) : frag;
      if (wd) box.className = "cf-wd";
      (unit === "char" ? Array.from(part) : [part]).forEach((piece) => {
        const s = document.createElement("span");
        s.className = cls;
        s.textContent = piece;
        box.appendChild(s);
        out.push(s);
      });
    });
    tn.parentNode.replaceChild(frag, tn);
  });
  node[key] = out;
  return out;
}
export const chars = (node) => split(node, "char", "cf-ch");
export const words = (node) => split(node, "word", "cf-w");

// the typing caret: a bar after the last typed character, appended once
function caret(node, cls) {
  if (!node.__cfCaret) {
    node.__cfCaret = document.createElement("span");
    node.__cfCaret.className = cls;
    node.appendChild(node.__cfCaret);
  }
  return node.__cfCaret;
}

export const TEXT = {
  // P01 slide-in from the right with blur, 10 frames, ease-out
  slidein(node, t, t0) {
    const p = span(t, t0, F(10)), e = ease.outCubic(p);
    show(node, Math.min(1, p / 0.4), "translateX(" + px(0.25 * W * (1 - e)) + ")", 12 * (1 - e));
  },
  // P02 fade exit, 6 frames
  fadeout(node, t, t0) { show(node, 1 - span(t, t0, F(6))); },
  // P03 rise exit: up and out, accelerating, 6 frames
  riseout(node, t, t0) {
    const p = span(t, t0, F(6));
    show(node, 1 - p, "translateY(" + px(-0.03 * H * ease.inCubic(p)) + ")", 6 * p);
  },
  // P04 icon pop, 4 frames to the peak
  pop(node, t, t0) { show(node, span(t, t0, F(2)), "scale(" + pop(t - t0).toFixed(4) + ")"); },
  // P05 rise-in with blur, 10 frames
  risein(node, t, t0) {
    const p = span(t, t0, F(10)), e = ease.outCubic(p);
    show(node, p, "translateY(" + px(0.025 * H * (1 - e)) + ")", 10 * (1 - e));
  },
  // P18 text blur-in, 7 frames
  blurin(node, t, t0) { const p = span(t, t0, F(7)); show(node, p, "none", 14 * (1 - ease.outCubic(p))); },
  // P33 blur-out, 4 frames
  blurout(node, t, t0) { const p = span(t, t0, F(4)); show(node, 1 - p, "none", 14 * p); },
  // P30 blur-swap: the element named by outSel blurs out over 4 frames while this one blurs in, 2 frames behind;
  // at t1, when given, this one blurs out in turn (P33, 4 frames)
  swap(node, t, t0, outSel, t1) {
    const old = document.querySelector(outSel);
    if (old) { const q = span(t, t0, F(4)); old.style.opacity = String((1 - q).toFixed(4)); old.style.filter = q > 0.01 ? "blur(" + (14 * q).toFixed(2) + "px)" : "none"; }
    const p = span(t, t0 + F(2), F(4)), q = t1 === undefined ? 0 : span(t, t1, F(4));
    show(node, p * (1 - q), "scale(" + lerp(1.08, 1, ease.outCubic(p)).toFixed(4) + ")", 14 * (1 - p) + 14 * q);
  },
  // P15 typing at cps characters a second (measured 47 to 60) with a bar caret that blinks once the line is done;
  // a .cf-ph placeholder in the same parent hides at the first character
  type(node, t, t0, cps = 52) {
    const list = chars(node), n = Math.max(0, Math.floor((t - t0) * cps + 1e-6)), done = t0 + list.length / cps;
    list.forEach((s, k) => { s.style.display = k < n ? "" : "none"; });
    const c = caret(node, "cf-caret");
    c.style.visibility = t >= t0 && (t < done || loop(t - done, 1) < 0.5) ? "visible" : "hidden";
    const ph = node.parentElement && node.parentElement.querySelector(".cf-ph");
    if (ph) ph.style.visibility = n > 0 ? "hidden" : "visible";
    node.style.visibility = "visible";
  },
  // P26 streamed reply: three pulsing dots for 12 frames, then the words arrive one by one over dur seconds behind a
  // block caret that fades once the reply is whole
  stream(node, t, t0, dur = 1.5) {
    if (!node.__cfDots) {
      node.__cfDots = document.createElement("span");
      node.__cfDots.className = "cf-dots";
      node.__cfDots.innerHTML = "<i></i><i></i><i></i>";
      node.insertBefore(node.__cfDots, node.firstChild);
    }
    const list = words(node), t1 = t0 + F(12), n = Math.ceil(list.length * span(t, t1, dur));
    show(node, span(t, t0, F(4)));
    node.__cfDots.style.display = t >= t0 && t < t1 ? "" : "none";
    Array.from(node.__cfDots.children).forEach((d, k) => { d.style.opacity = (0.35 + 0.65 * (0.5 + 0.5 * Math.sin(2 * Math.PI * (loop(t, 0.6) - k / 6)))).toFixed(3); });
    list.forEach((s, k) => {
      const dt = t - (t1 + (k * dur) / list.length);
      s.style.display = k < n ? "" : "none";
      s.style.opacity = span(dt, 0, F(4)).toFixed(3);
    });
    const c = caret(node, "cf-block");
    c.style.opacity = (t >= t1 ? 1 - span(t, t1 + dur, F(6)) : 0).toFixed(3);
  },
  // P29 kinetic words: each word blurs in and settles, one every step frames (measured 5), in reading order
  words(node, t, t0, step = 5) {
    words(node).forEach((s, k) => {
      const p = span(t, t0 + k * F(step), F(6)), e = ease.outCubic(p);
      show(s, p, "translateY(" + px(0.012 * H * (1 - e)) + ")", 12 * (1 - e));
    });
  },
};
