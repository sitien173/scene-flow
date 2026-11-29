// launch kit: where things sit in the frame. Sizes follow the frame from frame.js, never a fixed 1080 or 1920.
import { W, H } from "./frame.js";

export const TALL = H > W;
// a screen shot is drawn at this design size and scaled into place
export const SCREEN = { w: 1440, h: 900 };
// the laptop around the screen, in screen units: bezel all round, base lip below (laptop-mockup model)
export const LAPTOP = { left: -110, top: -36, right: 1550, bottom: 966 };
const LAP_W = LAPTOP.right - LAPTOP.left, LAP_H = LAPTOP.bottom - LAPTOP.top;
const LAP_CX = (LAPTOP.left + LAPTOP.right) / 2, LAP_CY = (LAPTOP.top + LAPTOP.bottom) / 2;
// content box: the 9:16 safe zone, or the style.md section 10 box of a 16:9 frame
export const BOX = TALL ? { x: W * 0.111, y: H * 0.15, w: W * 0.711, h: H * 0.5 }
                        : { x: W * 0.0833, y: H * 0.0741, w: W * 0.8333, h: H * 0.7593 };

// a rect is the top-left corner and the scale of a SCREEN-sized box
function centred(k, cx, cy, ox = SCREEN.w / 2, oy = SCREEN.h / 2) {
  return { x: cx - k * ox, y: cy - k * oy, s: k };
}

// screen close-up: 9:16 crops to the screen at full frame width, centred at 0.4 H; 16:9 fits it in the box
export function closeup() {
  if (TALL) return centred(W / SCREEN.w, W / 2, H * 0.4);
  return centred(Math.min(BOX.w / SCREEN.w, BOX.h / SCREEN.h), W / 2, BOX.y + BOX.h / 2);
}

// the whole laptop at a share of the frame width in 9:16, or of the box in 16:9, centred
function laptopAt(share) {
  const k = TALL ? (share * W) / LAP_W : share * Math.min(BOX.w / LAP_W, BOX.h / LAP_H);
  return centred(k, W / 2, TALL ? H * 0.4 : BOX.y + BOX.h / 2, LAP_CX, LAP_CY);
}

// device framing: 0.8, so the near edge of the P20 tilt stays inside the frame and the box
export const device = () => laptopAt(0.8);

// end card: the laptop at 0.9 W in 9:16; in 16:9 smaller, so the name above and the slogan below stay in the box
export function endFrame() {
  if (TALL) return laptopAt(0.9);
  const k = (0.55 * BOX.h) / LAP_H;
  return centred(k, W / 2, BOX.y + BOX.h * 0.5, LAP_CX, LAP_CY);
}

// P18: a shrunk screen becomes a quarter-width thumbnail at a corner of the close-up, inset 3.2% of its width,
// in the measured order top left, top right, bottom left, bottom right
export const CORNERS = 4;
export function thumb(i) {
  const c = closeup(), w = SCREEN.w * c.s, h = SCREEN.h * c.s, s = c.s / 4, inset = 0.032 * w;
  const tw = SCREEN.w * s, th = SCREEN.h * s;
  const x = i % 2 ? c.x + w - inset - tw : c.x + inset;
  const y = i < 2 ? c.y + inset : c.y + h - inset - th;
  return { x, y, s };
}

// P19: the recap grid, three cards over two, centred in the box, each with a label row below
export function grid(n) {
  const cols = 3, gap = BOX.w * (TALL ? 0.03 : 0.035);
  const cw = TALL ? (BOX.w - gap * (cols - 1)) / cols : BOX.w * 0.275;
  const ch = (cw * SCREEN.h) / SCREEN.w, label = TALL ? H * 0.04 : H * 0.065;
  const rows = Math.ceil(n / cols), rowH = ch + label;
  const top = (TALL ? H * 0.4 : BOX.y + BOX.h / 2) - (rows * rowH + (rows - 1) * gap) / 2;
  const cells = [];
  for (let i = 0; i < n; i++) {
    const r = Math.floor(i / cols), inRow = Math.min(cols, n - r * cols), c = i - r * cols;
    const rowW = inRow * cw + (inRow - 1) * gap;
    const x = W / 2 - rowW / 2 + c * (cw + gap), y = top + r * (rowH + gap);
    cells.push({ x, y, s: cw / SCREEN.w, w: cw, h: ch, labelY: y + ch });
  }
  return cells;
}

// zoom a rect about a frame point
export const zoomAbout = (r, px, py, z) => ({ ...r, x: px + z * (r.x - px), y: py + z * (r.y - py), s: r.s * z });
export const lerpRect = (a, b, p) => ({ ...a, x: a.x + (b.x - a.x) * p, y: a.y + (b.y - a.y) * p, s: a.s + (b.s - a.s) * p });
