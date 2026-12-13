// launch kit: the effects inside a shot, one function per named pattern measured on the reference promo. timeline.js lists them in
// window.LK_FX as [effect, selector, start, ...params]; index.js calls each one every frame with the seek time, and
// each one sets its element's whole state for that time, so out-of-order seeks are safe.
import { W } from "./frame.js";
import { BOX } from "./layout.js";
import { F, span, ease, lerp, spring, logoPop, pop } from "./motion.js";

const px = (v) => v.toFixed(2) + "px";
const kids = (node) => Array.from(node.children);
function show(node, op, transform, blur = 0) {
  node.style.opacity = String(Math.max(0, Math.min(1, op)).toFixed(4));
  node.style.visibility = op > 0.001 ? "visible" : "hidden";
  if (transform !== undefined) node.style.transform = transform;
  node.style.filter = blur > 0.05 ? "blur(" + blur.toFixed(2) + "px)" : "none";
}

// split a text element into one span per character, once, so the letter effects can move each one
export function letters(node) {
  if (!node.__lk) {
    const text = node.textContent;
    node.textContent = "";
    node.__lk = Array.from(text).map((ch) => {
      const s = document.createElement("span");
      s.className = "lk-ch";
      s.textContent = ch === " " ? "\u00a0" : ch;
      node.appendChild(s);
      return s;
    });
  }
  return node.__lk;
}

export const FX = {
  // P01 logo pop
  logo(node, t, t0) { show(node, span(t, t0, F(6)), "scale(" + logoPop(t - t0).toFixed(4) + ")"); },

  // P02 letter rise: each letter rises 0.6 em over 32 frames, 3.5 frames after the one before
  // when a mark sits before the word, the row starts with the mark centred and slides left over 30 frames
  letters(node, t, t0) {
    const fs = parseFloat(getComputedStyle(node).fontSize) || 100, row = node.parentElement;
    if (node.previousElementSibling) {
      const gap = parseFloat(getComputedStyle(row).columnGap) || 0;
      row.style.translate = px(((node.offsetWidth + gap) / 2) * (1 - ease.inOutCubic(span(t, t0, F(30))))) + " 0";
    }
    letters(node).forEach((s, k) => {
      const dt = t - t0 - k * F(3.5), p = span(dt, 0, F(32));
      show(s, span(dt, 0, F(14)), "translateY(" + px(0.6 * fs * (1 - ease.outCubic(p))) + ")", 6 * (1 - p));
    });
  },

  // P05 exit left: 22 frames, accelerating, with blur
  exit(node, t, t0) {
    const p = span(t, t0, F(22)), e = ease.inCubic(p);
    show(node, 1 - p * p, "translateX(" + px(-0.7 * W * e) + ")", 12 * p);
  },

  // P03 word roll: the children roll up one line at a time, decelerating, and stop on the last one in 1.6 s;
  // wait delays it, so it can start after an exit that clears the same spot
  roll(node, t, t0, wait = 0) {
    t0 += wait;
    const inner = node.firstElementChild, n = inner.children.length, lh = node.offsetHeight || 1;
    const pos = (n - 1) * ease.outCubic(span(t, t0, 1.6));
    show(node, span(t, t0, F(6)));
    inner.style.transform = "translateY(" + px(-pos * lh) + ")";
  },

  // P04 gradient shift across a word, 0.5 s
  shine(node, t, t0) { node.style.backgroundPosition = (100 * (1 - ease.inOutCubic(span(t, t0, 0.5)))).toFixed(2) + "% 50%"; },

  // P06 letter spread: the letters drift apart by a quarter em each over 38 frames, less when the line would leave
  // the content box centred on the frame
  spread(node, t, t0) {
    const fs = parseFloat(getComputedStyle(node).fontSize) || 100, chars = letters(node), mid = (chars.length - 1) / 2;
    const room = 2 * Math.min(W / 2 - BOX.x, BOX.x + BOX.w - W / 2) - chars.reduce((a, s) => a + s.offsetWidth, 0);
    const gap = Math.max(0, Math.min(0.25 * fs, room / Math.max(1, chars.length - 1)));
    const e = ease.outCubic(span(t, t0, F(38)));
    chars.forEach((s, k) => { s.style.transform = "translateX(" + px((k - mid) * gap * e) + ")"; });
  },

  // P07 text to pill: the text collapses in 5 frames; the pill grows over 10 frames past its width, then narrows
  pill(node, t, t0, textSel) {
    const text = document.querySelector(textSel);
    if (text) { const c = span(t, t0, F(5)); show(text, 1 - c, "scale(" + lerp(1, 0.1, ease.inCubic(c)).toFixed(4) + ",1)"); }
    const g = span(t, t0 + F(5), F(10)), n = span(t, t0 + F(15), F(10));
    const sx = g < 1 ? lerp(0.05, 1.35, ease.outCubic(g)) : lerp(1.35, 1, ease.inOutCubic(n));
    show(node, span(t, t0 + F(5), F(3)), "scale(" + sx.toFixed(4) + "," + lerp(0.5, 1, ease.outCubic(g)).toFixed(4) + ")");
  },

  // P11 to P13 island: the pill widens in 6 frames, the panel unfolds on a spring while its content fades in over
  // 12 frames; at close the content fades and the panel folds back into the pill over 15 frames
  island(node, t, t0, t1) {
    if (!node.__open) {
      const [w, h] = (node.dataset.open || "1100x560").split("x").map(Number);
      node.__open = { w, h, cw: node.offsetWidth, ch: node.offsetHeight };
    }
    const o = node.__open, panel = node.querySelector(".lk-isl-panel"), head = node.querySelector(".lk-isl-head");
    if (panel) { panel.style.width = px(o.w); panel.style.height = px(o.h); }
    const wOpen = ease.outCubic(span(t, t0, F(6))), hOpen = spring(t - t0 - F(6));
    const c = t1 === undefined ? 0 : span(t, t1, F(15));
    const wk = wOpen * (1 - ease.inOutCubic(c)), hk = hOpen * (1 - ease.inOutCubic(span(t, t1 ?? 1e9, F(12))));
    node.style.width = px(lerp(o.cw, o.w, wk));
    node.style.height = px(lerp(o.ch, o.h, hk));
    node.style.borderRadius = px(lerp(o.ch / 2, 48, Math.min(1, hk)));
    const content = span(t, t0 + F(6), F(12)) * (1 - span(t, t1 ?? 1e9, F(6)));
    if (panel) show(panel, content);
    if (head) show(head, 1 - content);
  },

  // P11 status: the island's dot turns from idle to done and its label swaps, 12 frames
  status(node, t, t0) {
    const p = ease.inOutCubic(span(t, t0, F(12)));
    node.querySelectorAll(".idle").forEach((s) => show(s, 1 - p));
    node.querySelectorAll(".done").forEach((s) => show(s, p));
  },

  // P15 burst: the children fly out from the middle to their places, 22 frames, 2 frames apart
  burst(node, t, t0) {
    const bw = node.offsetWidth / 2, bh = node.offsetHeight / 2;
    kids(node).forEach((c, k) => {
      const dt = t - t0 - k * F(2), e = ease.outCubic(span(dt, 0, F(22)));
      const dx = bw - (c.offsetLeft + c.offsetWidth / 2), dy = bh - (c.offsetTop + c.offsetHeight / 2);
      show(c, span(dt, 0, F(5)), "translate(" + px(dx * (1 - e)) + "," + px(dy * (1 - e)) + ") scale(" + pop(dt).toFixed(4) + ")");
    });
  },

  // P16 focus: a tilted, blurred card turns to face the camera and sharpens in 14 frames
  focus(node, t, t0) {
    const e = ease.outCubic(span(t, t0, F(14)));
    show(node, 1, "perspective(1600px) rotateX(" + (25 * (1 - e)).toFixed(3) + "deg) rotateY(" + (-12 * (1 - e)).toFixed(3)
      + "deg) scale(" + lerp(0.92, 1, e).toFixed(4) + ")", 6 * (1 - e));
  },

  // P17 rows: each row slides in from the right over 14 frames, 5 frames after the one before
  rows(node, t, t0) {
    const w = node.offsetWidth;
    kids(node).forEach((c, k) => {
      const p = span(t - t0 - k * F(5), 0, F(14));
      show(c, p, "translateX(" + px(0.25 * w * (1 - ease.outCubic(p))) + ")");
    });
  },

  // pops: the children pop in one after another, step seconds apart
  pops(node, t, t0, step = 0.2) {
    kids(node).forEach((c, k) => { const dt = t - t0 - k * step; show(c, span(dt, 0, F(4)), "scale(" + pop(dt).toFixed(4) + ")"); });
  },

  // P22 converge: the cards pop in every 0.2 s, then fly one by one into the middle every 0.25 s
  converge(node, t, t0, t1) {
    const bw = node.offsetWidth / 2, bh = node.offsetHeight / 2;
    kids(node).forEach((c, k) => {
      const dp = t - t0 - k * 0.2, f = ease.inOutCubic(span(t, t1 + k * 0.25, F(20)));
      const dx = bw - (c.offsetLeft + c.offsetWidth / 2), dy = bh - (c.offsetTop + c.offsetHeight / 2);
      show(c, span(dp, 0, F(4)) * (1 - span(f, 0.85, 0.15)),
        "translate(" + px(dx * f) + "," + px(dy * f) + ") scale(" + (pop(dp) * lerp(1, 0.05, f)).toFixed(4) + ")");
    });
  },

  // P24 dot to island: a dot appears where the cards met, then rises and widens into the island pill in 0.8 s
  dot(node, t, t0, rise = 0) {
    const e = ease.outCubic(span(t, t0, 0.8)), ratio = node.offsetHeight / (node.offsetWidth || 1);
    const s = lerp(0.3, 1, e), sx = lerp(ratio, 1, ease.inOutCubic(span(t, t0 + 0.2, 0.6)));
    show(node, span(t, t0 - 0.3, F(6)), "translateY(" + px(rise * (1 - e)) + ") scale(" + (s * sx).toFixed(4) + "," + s.toFixed(4) + ")");
  },
};

// P28, P29, P30: the end card. The mark rises out from behind its mask edge with a blur 57 frames after the cut, over
// 34 frames; the slogan blurs in and rises 3 px over 8 frames at 94 frames; the frame fades to white over the last 30.
export function endCard(t, ec, end) {
  const rise = document.getElementById("ec-rise"), slogan = document.getElementById("ec-slogan"), white = document.getElementById("lk-white");
  if (rise) {
    const p = span(t, ec + F(57), F(34)), e = ease.outCubic(p);
    show(rise, p > 0 ? 1 : 0, "translateY(" + (140 * (1 - e)).toFixed(2) + "%)", 10 * (1 - e));
  }
  if (slogan) { const p = span(t, ec + F(94), F(8)); show(slogan, p, "translateY(" + px(3 * (1 - p)) + ")", 6 * (1 - p)); }
  if (white) show(white, span(t, end - F(30), F(30)));
}

// captions (9:16): the pill enters with a blur and a slight scale-up over 7 frames; at a sentence end it leaves
// with a blur and a fade over 12 frames. A 16:9 frame keeps plain subtitles, so it is left alone.
export function captions(nodes, t) {
  nodes.forEach((c, k) => {
    const p = span(t, c.s, F(7)), q = c.last ? span(t, c.e - F(12), F(12)) : 0;
    c.node.style.transform = "scale(" + lerp(0.92, 1, ease.outCubic(p)).toFixed(4) + ")";
    c.node.style.filter = 8 * (1 - p) + 8 * q > 0.05 ? "blur(" + (8 * (1 - p) + 8 * q).toFixed(2) + "px)" : "none";
    c.node.style.opacity = String((1 - q).toFixed(4));
  });
}
