// 2D overlays drawn over the canvas: callout pill with leader line and dot that tracks a 3D anchor, 2D card, big yellow
// text, label, X and check marks, and the diagonal sun sweep. They are DOM, drawn from the local time of the vignette and
// from the camera of the frame, so they are a pure function of the frame. Styles are in theme.css (.tv-*); every element
// with text has class tv-text. Sizes are measured on the reference (1080 x 1920 px).
import type {CSSProperties, FC} from 'react';
import {createContext, useContext, useLayoutEffect, useRef, useState} from 'react';
import * as THREE from 'three';
import {manifest} from '../../lib/manifest';
import {camOf, type Cam, type Vec3} from './camera';
import {useVignetteClock} from './frame';
import {clamp01, ease, frames, overshoot, progress} from './motion';

const W = manifest.width;
const H = manifest.height;

/** The camera that the overlay of the frame projects through. */
export const OverlayCamera = createContext<Cam>(camOf({pos: [0, 2, 10], look: [0, 1, 0]}));

// Safe zone for words: in 9:16 the area `npm run check` warns about, x 120 to 888 and y 288 to 1248, with the right edge
// at 780 below y 840 where the action rail of a platform widens. 16:9 is the style.md safe area.
const SAFE =
  H > W
    ? {left: 120, right: 888, top: 288, bottom: 1248, step: 840, narrow: 780}
    : {left: 160, right: 1760, top: 80, bottom: 900, step: Infinity, narrow: 1760};
const ZONE = H > W ? [471, 840] : [80, 860]; // pills sit between these y, clear of the caption band above or the subtitles below
const PILL_H = 120; // outer height at 62 px text
const MAX_W = SAFE.right - SAFE.left;

/** A world point, or a point at the position of an object. */
export type Anchor = Vec3;

/** Screen point of an anchor seen by the camera of the frame. */
export function screenOf(anchor: Anchor, cam: Cam): {x: number; y: number; behind: boolean} {
  const camera = new THREE.PerspectiveCamera(cam.fov, W / H, 0.1, 200);
  camera.position.copy(cam.position);
  camera.quaternion.copy(cam.quaternion);
  camera.updateMatrixWorld();
  const p = new THREE.Vector3(...anchor).project(camera);
  return {x: ((p.x + 1) / 2) * W, y: ((1 - p.y) / 2) * H, behind: p.z > 1};
}

// Top left corner that keeps a w x h box inside SAFE, moving it no further than needed.
function fit(left: number, top: number, w: number, h: number): {x: number; y: number} {
  const y = Math.min(SAFE.bottom - h, Math.max(SAFE.top, top));
  const right = y + h > SAFE.step ? SAFE.narrow : SAFE.right;
  return {x: Math.min(right - w, Math.max(SAFE.left, left)), y};
}

/** The size of an element as the browser lays it out. The layout effect measures it, and a size change draws once more before paint. */
function useSize(on: boolean): [React.RefObject<HTMLDivElement | null>, {w: number; h: number}] {
  const ref = useRef<HTMLDivElement | null>(null);
  const [size, setSize] = useState({w: 0, h: 0});
  useLayoutEffect(() => {
    const el = ref.current;
    if (!on || !el) {
      return;
    }
    const w = el.offsetWidth;
    const h = el.offsetHeight;
    if (w !== size.w || h !== size.h) {
      setSize({w, h});
    }
  });
  return [ref, size];
}

type TextOrFn = string | ((t: number) => string);
const textAt = (text: TextOrFn, t: number): string => (typeof text === 'function' ? text(t) : text);

/**
 * Callout pill: enters over 10 frames from 80 % scale with a fade, overshoots to 103.7 % at frame 6, settles by frame 10;
 * the leader line draws over frames 4-8, the dot lands at frame 8; holds `hold` seconds (default 1.5) after the entry;
 * fades out over 4 frames without scaling. `before` is the start time of the next pill, which ends this one.
 * `place` fixes the pill center (clamped to the zone); otherwise the pill sits `gap` px above the anchor.
 */
export const Callout: FC<{text: string; anchor: Anchor; at?: number; hold?: number; gap?: number; place?: {x: number; y: number} | null; dx?: number; before?: number}> = ({
  text,
  anchor,
  at = 0,
  hold = 1.5,
  gap = 230,
  place = null,
  dx = 0,
  before,
}) => {
  const {t} = useVignetteClock();
  const cam = useContext(OverlayCamera);
  const naturalEnd = at + frames(10) + hold;
  const end = before === undefined ? naturalEnd : Math.min(naturalEnd, before - frames(4));
  const f = (t - at) * 30;
  const out = clamp01((t - end) / frames(4));
  const on = f >= 0 && out < 1;
  const [ref, size] = useSize(on);
  if (!on) {
    return null;
  }
  const a = screenOf(anchor, cam);
  const width = Math.min(MAX_W, size.w || 400);
  const half = width / 2;
  let cx = place ? place.x : a.x + dx;
  let cy = place ? place.y : a.y - gap;
  cx = Math.min(SAFE.right - half, Math.max(SAFE.left + half, cx));
  cy = Math.min(ZONE[1] - PILL_H / 2, Math.max(ZONE[0] + PILL_H / 2, cy));
  const fade = 1 - out;
  const scale = 0.8 + 0.2 * overshoot(f / 10, {over: 0.185, at: 0.6});
  // the leader leaves the pill edge facing the dot
  const sy = a.y > cy + PILL_H / 2 ? cy + PILL_H / 2 : a.y < cy - PILL_H / 2 ? cy - PILL_H / 2 : cy;
  const sx = sy === cy ? (a.x > cx ? cx + half : cx - half) : Math.min(cx + half - 60, Math.max(cx - half + 60, a.x));
  const len = Math.hypot(a.x - sx, a.y - sy);
  const draw = clamp01((f - 4) / 4);
  const dotScale = clamp01((f - 8) / 2);
  return (
    <>
      <div
        ref={ref}
        className="tv-pill tv-text"
        style={{
          visibility: 'visible',
          left: cx - half,
          top: cy - PILL_H / 2,
          maxWidth: MAX_W,
          opacity: clamp01(f / 4) * fade,
          transform: `scale(${scale.toFixed(4)})`,
        }}
      >
        {text.toUpperCase()}
      </div>
      <div
        className="tv-line"
        style={{visibility: 'visible', left: sx, top: sy, width: len * draw, opacity: fade, transform: `rotate(${Math.atan2(a.y - sy, a.x - sx)}rad)`}}
      />
      <div
        className="tv-dot"
        style={{visibility: 'visible', left: a.x, top: a.y, opacity: fade * (dotScale > 0 ? 1 : 0), transform: `translate(-50%, -50%) scale(${dotScale})`}}
      />
    </>
  );
};

/**
 * 2D card: slides in from the top left over 18 frames, ease-out, no overshoot; square corners; green header (140 px);
 * drifts up 1 px every 3 frames; exits by shrinking into its anchor over 8 frames. body may be a function of local time.
 * x defaults to the centered position; the card is kept inside the safe zone.
 */
export const Card: FC<{title: string; body?: TextOrFn; at?: number; hold?: number; anchor?: Anchor | null; x?: number | null; y?: number; width?: number}> = ({
  title,
  body = '',
  at = 0,
  hold = 2.5,
  anchor = null,
  x = null,
  y = 400,
  width = 620,
}) => {
  const {t} = useVignetteClock();
  const cam = useContext(OverlayCamera);
  const end = at + frames(18) + hold;
  const f = (t - at) * 30;
  const out = clamp01((t - end) / frames(8));
  const on = f >= 0 && out < 1;
  const [ref, size] = useSize(on);
  if (!on) {
    return null;
  }
  const slide = ease(f / 18, 'out');
  const driftY = -Math.max(0, f - 18) / 3;
  const box = fit(x === null ? (W - width) / 2 : x, y, width, size.h);
  let origin = '0px 0px';
  if (anchor) {
    const a = screenOf(anchor, cam);
    origin = `${a.x - box.x}px ${a.y - box.y}px`;
  }
  const style: CSSProperties = {
    visibility: 'visible',
    width,
    left: box.x,
    top: box.y,
    transformOrigin: origin,
    opacity: clamp01(f / 4),
    transform: `translate(${-260 * (1 - slide)}px, ${-260 * (1 - slide) + driftY}px) scale(${1 - out})`,
  };
  return (
    <div ref={ref} className="tv-card" style={style}>
      <div className="tv-card-h tv-text">{title.toUpperCase()}</div>
      <div className="tv-card-b tv-text">{textAt(body, t)}</div>
    </div>
  );
};

type TextProps = {text: TextOrFn; at?: number; hold?: number; x?: number; y?: number; size?: number; color?: string | null};

function PlainText({cls, popIn, text, at = 0, hold = 1.5, x = W / 2, y = 640, size, color = null}: TextProps & {cls: string; popIn: boolean; size: number}) {
  const {t} = useVignetteClock();
  const on = t >= at && t < at + hold;
  const [ref, measured] = useSize(on);
  if (!on) {
    return null;
  }
  const content = String(textAt(text, t)).toUpperCase();
  // the line wraps at the safe zone's width; the box, at its largest pop-in scale, stays inside the zone
  const k = popIn ? 1.04 : 1;
  const maxWidth = ((y > SAFE.step ? SAFE.narrow : SAFE.right) - SAFE.left) / k;
  const pad = size * 0.1; // glyph ink and the text stroke reach past the line box
  const bw = measured.w * k + 2 * pad;
  const bh = measured.h * k + 2 * pad;
  const box = fit(x - bw / 2, y - bh / 2, bw, bh);
  const s = popIn ? 0.8 + 0.2 * overshoot(progress(t, at, frames(6)), {over: 0.2, at: 0.6}) : 1;
  return (
    <div
      ref={ref}
      className={`${cls} tv-text`}
      style={{
        visibility: 'visible',
        fontSize: size,
        color: color ?? undefined,
        maxWidth,
        left: box.x + bw / 2,
        top: box.y + bh / 2,
        transform: `translate(-50%, -50%) scale(${s.toFixed(4)})`,
      }}
    >
      {content}
    </div>
  );
}

/** Big yellow text (dark outline), at least 104 px / 800; pops in over 6 frames, cuts out. text may be a function of local time. */
export const BigText: FC<TextProps> = ({size = 104, ...props}) => <PlainText cls="tv-big" popIn size={size} {...props} />;

/** Plain label (ink, 62 px / 800 by default), for numbers and short words; text may be a function of local time. */
export const Label: FC<TextProps> = ({size = 62, ...props}) => <PlainText cls="tv-label" popIn={false} size={size} {...props} />;

/** X mark (red, shrinks into place over 9 frames) or check mark (green, draws over 15 frames) at an anchor. */
export const Mark: FC<{kind?: 'x' | 'check'; anchor: Anchor; at?: number; hold?: number; size?: number}> = ({kind = 'check', anchor, at = 0, hold = 1.2, size = 150}) => {
  const {t} = useVignetteClock();
  const cam = useContext(OverlayCamera);
  if (!(t >= at && t < at + hold)) {
    return null;
  }
  const a = screenOf(anchor, cam);
  let s = 1;
  let drawn = 1;
  if (kind === 'x') {
    s = 1 + 0.6 * (1 - ease(progress(t, at, frames(9)), 'out'));
  } else {
    drawn = ease(progress(t, at, frames(15)), 'out');
  }
  const path = kind === 'x' ? 'M20 20 L80 80 M80 20 L20 80' : 'M16 54 L40 78 L86 24';
  const dash: CSSProperties = {strokeDasharray: '200', strokeDashoffset: String(200 * (1 - drawn))};
  return (
    <div className={`tv-mark tv-${kind}`} style={{visibility: 'visible', width: size, height: size, left: a.x, top: a.y, transform: `translate(-50%, -50%) scale(${s})`}}>
      <svg viewBox="0 0 100 100">
        <path className="tv-mark-ink" d={path} style={dash} />
        <path className="tv-mark-fill" d={path} style={dash} />
      </svg>
    </div>
  );
};

/** Sun sweep: a diagonal yellow ray crosses the frame from top left to bottom right over 24 frames. */
export const Sweep: FC<{at?: number; dur?: number}> = ({at = 0, dur = frames(24)}) => {
  const {t} = useVignetteClock();
  if (!(t >= at && t < at + dur)) {
    return null;
  }
  const x = ease(progress(t, at, dur), 'inOut');
  return <div className="tv-sweep" style={{visibility: 'visible', transform: `translate(${-900 + 2100 * x}px, ${-1000 + 2400 * x}px) rotate(-35deg)`}} />;
};
