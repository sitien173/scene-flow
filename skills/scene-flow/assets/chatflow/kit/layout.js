// chatflow kit: where the camera looks. Sizes follow the frame from frame.js, never a fixed frame size.
import { W, H } from "./frame.js";

export const TALL = H > W;
// content box: the 9:16 safe zone, or the style.md section 10 box of a 16:9 frame
export const BOX = TALL ? { x: W * 0.111, y: H * 0.15, w: W * 0.711, h: H * 0.5 }
                        : { x: W * 0.0833, y: H * 0.0741, w: W * 0.8333, h: H * 0.7593 };
// the camera's focus point: a push or pan brings its target here. 9:16 keeps it under the caption band.
export const FOCUS = TALL ? { x: W / 2, y: H * 0.45 } : { x: W / 2, y: BOX.y + BOX.h / 2 };

// an element's box in the coordinates of an ancestor layer, read from the live page and divided by the page scale,
// so a preview that shrinks the frame reads the same numbers as a render
export function boxIn(node, layer) {
  const root = layer.closest("#root") || layer, k = root.getBoundingClientRect().width / W || 1;
  const a = node.getBoundingClientRect(), b = layer.getBoundingClientRect();
  return { x: (a.left - b.left) / k, y: (a.top - b.top) / k, w: a.width / k, h: a.height / k };
}
export const centre = (r) => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 });
