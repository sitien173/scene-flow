// Effects inside a shot, each a pure function of time: given an element and t, it sets that element's look.
// Durations are frames at 30 fps, measured on the reference (research SPEC.md, section Hiệu ứng).
import { FPS, span, ease } from "./camera.js";

const F = (n) => n / FPS;
const px = (v) => v.toFixed(2) + "px";

// Typed text: one character per 1/cps second, plus one frame at each space. Returns the time the last character lands.
export function typeOn(el, t, t0, cps) {
  const text = el.dataset.text || "";
  let at = t0, n = 0;
  for (const ch of text) {
    at += 1 / cps + (ch === " " ? F(1) : 0);
    if (at <= t) n++;
  }
  const shown = Array.from(text).slice(0, n).join("");
  if (el.textContent !== shown) el.textContent = shown;
  return at;
}

// The text caret: solid while typing, blinking at 1 Hz after, hidden outside [t0, t1).
export function caret(el, t, t0, typed, t1) {
  const on = t >= t0 && t < t1 && (t < typed || Math.floor((t - typed) * 2) % 2 === 0);
  el.style.opacity = on ? "1" : "0";
}

// A typed prompt shrinks into its floor label over 7 frames.
export function toLabel(box, label, t, t0) {
  const u = ease.out3(span(t, t0, F(7)));
  box.style.opacity = String(1 - u);
  box.style.transform = "scale(" + (1 - 0.6 * u).toFixed(4) + ")";
  label.style.opacity = String(u);
}

// A connector draws along its path: the path has pathLength 1.
export function drawLine(path, u) {
  path.style.strokeDashoffset = String(1 - u);
  path.style.opacity = u > 0 ? "1" : "0";
}

// A streamed reply: 2 words a frame, each fading in over 2 frames. Words are .pc-w spans (index.js splits them).
export function stream(el, t, t0, wpf = 2) {
  el.querySelectorAll(".pc-w").forEach((w, i) => {
    w.style.opacity = String(span(t, t0 + F(Math.floor(i / wpf)), F(2)));
  });
}

// An option lights up over 2 frames.
export function choose(el, t, t0) {
  el.style.setProperty("--on", String(span(t, t0, F(2))));
}

// A button presses: down to 92% in 2 frames, back in 4.
export function press(el, t, t0) {
  const s = t < t0 ? 1 : t < t0 + F(2) ? 1 - 0.08 * span(t, t0, F(2)) : 0.92 + 0.08 * span(t, t0 + F(2), F(4));
  el.style.transform = "scale(" + s.toFixed(4) + ")";
}

// The mouse pointer comes up from below the frame onto the target in 0.7 s (ease out), clicks at tc, rests 0.8 s, leaves.
export function cursorTo(cur, target, t, t0, tc, frame) {
  if (t < t0 || t >= tc + 0.8) { cur.style.opacity = "0"; return; }
  const r = target.getBoundingClientRect(), root = frame.getBoundingClientRect();
  const k = root.width / frame.offsetWidth || 1;
  const tx = (r.left + r.width / 2 - root.left) / k, ty = (r.top + r.height / 2 - root.top) / k;
  const u = ease.out3(span(t, t0, 0.7));
  const x = tx + (frame.offsetWidth * 0.5 - tx) * 0.35 * (1 - u), y = ty + (frame.offsetHeight + 80 - ty) * (1 - u);
  const s = t >= tc && t < tc + F(3) ? 0.85 : 1;
  cur.style.opacity = "1";
  cur.style.transform = "translate(" + px(x) + "," + px(y) + ") scale(" + s + ")";
}

// Skeleton blocks resolve one after another, 0.25 s apart, each over 0.25 s.
export function resolve(el, t, t0, step = 0.25) {
  el.querySelectorAll(".pc-sk").forEach((b, i) => b.style.setProperty("--sk", String(1 - span(t, t0 + i * step, 0.25))));
}

// A device frame flips in about its vertical axis from the right over 10 frames.
export function flipIn(el, t, t0) {
  const u = span(t, t0, F(10));
  el.style.opacity = u > 0 ? "1" : "0";
  el.style.transform = "perspective(1600px) rotateY(" + (-90 * (1 - ease.out3(u))).toFixed(2) + "deg)";
}

// A pop over 3 frames: a dialog or a status badge.
export function pop(el, t, t0) {
  const u = ease.out3(span(t, t0, F(3)));
  el.style.opacity = String(u);
  el.style.transform = "scale(" + (0.86 + 0.14 * u).toFixed(4) + ")";
}

// The success card replaces its dialog: the dialog fades in 3 frames, the .pc-si items show 6 frames apart, 3 frames each.
export function success(el, t, t0, dialog) {
  if (dialog) dialog.style.opacity = String(1 - span(t, t0, F(3)));
  el.style.opacity = t >= t0 ? "1" : "0";
  el.querySelectorAll(".pc-si").forEach((item, i) => {
    const u = ease.out3(span(t, t0 + F(6 * i), F(3)));
    item.style.opacity = String(u);
    item.style.transform = "translateY(" + px(24 * (1 - u)) + ")";
  });
}

// A card stacks on from the lower right, blurred, over 3 frames.
export function stackIn(el, t, t0) {
  const u = ease.out3(span(t, t0, F(3)));
  el.style.opacity = String(span(t, t0, F(1)));
  el.style.transform = "translate(" + px(80 * (1 - u)) + "," + px(110 * (1 - u)) + ")";
  el.style.filter = u < 1 ? "blur(" + px(10 * (1 - u)) + ")" : "none";
}

// Text that shows on its word: up 24 px and in over 6 frames.
export function show(el, t, t0) {
  const u = ease.out3(span(t, t0, F(6)));
  el.style.opacity = String(u);
  el.style.transform = "translateY(" + px(24 * (1 - u)) + ")";
}

// The slogan pill resolves over 10 frames: from a grey blur to sharp black.
export function pillIn(el, t, t0) {
  const u = ease.out3(span(t, t0, F(10)));
  el.style.opacity = String(span(t, t0, F(2)));
  el.style.filter = u < 1 ? "blur(" + px(12 * (1 - u)) + ")" : "none";
  el.style.setProperty("--ink-mix", (u * 100).toFixed(1) + "%");
}

// A name written on letter by letter: one letter every 1.5 frames from t0, or spread evenly over d seconds.
export function wordmark(el, t, t0, d) {
  const text = el.dataset.text ?? (el.dataset.text = el.textContent);
  const letters = Array.from(text);
  const step = d ? d / Math.max(1, letters.length) : F(1.5);
  const n = t < t0 ? 0 : Math.min(letters.length, Math.floor((t - t0) / step) + 1);
  const shown = letters.slice(0, n).join("");
  if (el.textContent !== shown) el.textContent = shown;
}

// The caret becomes the mark: the caret blinks, turns into a dot 5 frames after t0, splits into three dots 2 frames
// later and gathers them into the cluster by frame 31 (measured f105 to f136). Returns the time the mark is whole.
export function caretToMark(caretEl, dots, logo, t, t0) {
  const dot = t0 + F(5), split = t0 + F(7), whole = t0 + F(31);
  caretEl.style.opacity = t >= t0 && t < split ? "1" : "0";
  const squash = ease.out3(span(t, dot, F(2)));
  caretEl.style.transform = "scaleY(" + (1 - 0.82 * squash).toFixed(4) + ")";
  caretEl.style.borderRadius = squash > 0 ? "50%" : "0";
  const u = ease.inOut2(span(t, split, whole - split));
  const fade = logo ? span(t, whole, F(4)) : 0;
  dots.forEach((d, i) => {
    const [ax, ay] = [[-1.6, 0], [0, 0], [1.6, 0]][i];
    const [bx, by] = [[-0.62, 0.36], [0, -0.72], [0.62, 0.36]][i];
    d.style.opacity = t >= split ? String(1 - fade) : "0";
    d.style.transform = "translate(" + (ax + (bx - ax) * u).toFixed(4) + "em," + (ay + (by - ay) * u).toFixed(4) + "em)";
  });
  if (logo) {
    logo.style.opacity = String(fade);
    logo.style.transform = "scale(" + (0.7 + 0.3 * ease.out3(fade)).toFixed(4) + ")";
  }
  return whole;
}

// The dark end card: the glow dot at frame 2, the line draws frames 11 to 17, the name writes on frames 17 to 31,
// the slogan label shows at frame 30 (measured f750 to f781).
export function endCard(els, t, t0) {
  const u = ease.out3(span(t, t0 + F(2), F(3)));
  els.dot.style.transform = "scale(" + u.toFixed(4) + ")";
  els.line.style.transform = "scaleX(" + ease.out3(span(t, t0 + F(11), F(6))).toFixed(4) + ")";
  wordmark(els.name, t, t0 + F(17), F(14));
  show(els.label, t, t0 + F(30));
}
