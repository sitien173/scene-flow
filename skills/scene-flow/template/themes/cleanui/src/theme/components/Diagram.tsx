import type {FC} from 'react';
import {useCurrentFrame, useVideoConfig} from 'remotion';
import {useGsapTimeline} from '@remotion/gsap';
import {useCues} from '../../lib/cue';
import {draw, pop} from '../kit/motion';

export type DiagramNode = {
  id: string;
  label: string;
  /**
   * Horizontal card center. A value <= 1 is normalized: 0 puts the card against the left edge
   * of the content safe box and 1 against the right edge, so the whole card stays inside it.
   * A value > 1 is a frame pixel coordinate and is not clamped.
   */
  x: number;
  /** Vertical card center. Same rule as `x`: <= 1 is normalized to the safe box, > 1 is pixels. */
  y: number;
  at: string;
};

export type DiagramWire = {
  from: string;
  to: string;
  at: string;
  packetAt?: string;
};

export type DiagramProps = {
  nodes: DiagramNode[];
  wires: DiagramWire[];
  period?: number;
};

type Box = {x: number; y: number; w: number; h: number};

// Deterministic card width: a fixed per-character estimate for 42px bold text, no runtime measurement.
const CHAR_W = 25;
const CARD_CHROME = 68; // padding 2 x 20, dot 14, gap 14

function elbowPath(a: Box, b: Box): string {
  const ax = a.x + a.w / 2;
  const ay = a.y + a.h / 2;
  const bx = b.x + b.w / 2;
  const by = b.y + b.h / 2;
  const vertical = Math.abs(by - ay) - (a.h + b.h) / 2 > Math.abs(bx - ax) - (a.w + b.w) / 2;
  const pts: [number, number][] = vertical
    ? (() => {
        const y1 = by > ay ? a.y + a.h : a.y;
        const y2 = by > ay ? b.y : b.y + b.h;
        const my = (y1 + y2) / 2;
        return [
          [ax, y1],
          [ax, my],
          [bx, my],
          [bx, y2],
        ];
      })()
    : (() => {
        const x1 = bx > ax ? a.x + a.w : a.x;
        const x2 = bx > ax ? b.x : b.x + b.w;
        const mx = (x1 + x2) / 2;
        return [
          [x1, ay],
          [mx, ay],
          [mx, by],
          [x2, by],
        ];
      })();
  return 'M' + pts.map(([px, py]) => `${px.toFixed(1)} ${py.toFixed(1)}`).join(' L');
}

export const Diagram: FC<DiagramProps> = ({nodes, wires, period = 1.2}) => {
  const frame = useCurrentFrame();
  const {width, height, fps} = useVideoConfig();
  const isWide = width > 1200;
  const t = frame / fps;

  const nodeCueCount = nodes.length;
  const wireCueCount = wires.length;
  const allTimes = useCues([
    ...nodes.map((n) => n.at),
    ...wires.map((w) => w.at),
    ...wires.map((w) => w.packetAt),
  ]);
  const nodeTimes = allTimes.slice(0, nodeCueCount);
  const wireTimes = allTimes.slice(nodeCueCount, nodeCueCount + wireCueCount);
  const packetTimes = allTimes.slice(nodeCueCount + wireCueCount);

  const ref = useGsapTimeline<HTMLDivElement>(
    ({timeline, selector}) => {
      nodeTimes.forEach((time, index) => {
        if (time !== undefined) {
          pop(timeline, selector(`[data-diag-node="${index}"]`), time, 0.4, 0.8);
        }
      });
      wireTimes.forEach((time, index) => {
        if (time !== undefined) {
          draw(timeline, selector(`[data-diag-wire="${index}"]`), time, 0.4);
        }
      });
    },
    {dependencies: [...nodeTimes, ...wireTimes]},
  );

  // Content safe box. Normalized (0..1) coordinates map to card centers inside this box shrunk by
  // half a card on each side, so the whole card stays inside the box. Values > 1 are frame pixels.
  const safe = isWide
    ? {left: 280, top: 180, width: 1360, height: 640}
    : {left: 140, top: 480, width: 620, height: 680};
  const nodeW = isWide ? 280 : 240;
  const nodeH = 104;
  const cardW = (label: string) => Math.max(nodeW, Math.ceil(label.length * CHAR_W + CARD_CHROME));
  const maxW = Math.max(nodeW, ...nodes.map((n) => cardW(n.label)));
  const area = {
    left: safe.left + maxW / 2,
    top: safe.top + nodeH / 2,
    width: safe.width - maxW,
    height: safe.height - nodeH,
  };

  const boxes = new Map<string, Box>();
  const resolvedNodes = nodes.map((node) => {
    const cx = node.x <= 1 ? area.left + node.x * area.width : node.x;
    const cy = node.y <= 1 ? area.top + node.y * area.height : node.y;
    const w = cardW(node.label);
    const box: Box = {x: cx - w / 2, y: cy - nodeH / 2, w, h: nodeH};
    boxes.set(node.id, box);
    return {node, box};
  });

  const resolvedWires = wires.map((wire, index) => {
    const fromBox = boxes.get(wire.from);
    const toBox = boxes.get(wire.to);
    const d = fromBox && toBox ? elbowPath(fromBox, toBox) : '';
    return {wire, index, d, packetStart: packetTimes[index]};
  });

  return (
    <div ref={ref} style={{position: 'absolute', inset: 0}}>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        width={width}
        height={height}
        style={{position: 'absolute', inset: 0, pointerEvents: 'none'}}
        aria-hidden="true"
      >
        {resolvedWires.map(({index, d, packetStart}) => {
          if (!d) {
            return null;
          }
          const packetActive = packetStart !== undefined && t >= packetStart;
          const rawPhase = packetActive ? (t - packetStart + index * 0.37) % period : 0;
          const phase = ((rawPhase % period) + period) % period / period;
          const packetOpacity = packetActive ? Math.min(1, Math.max(0, (t - packetStart) / 0.2)) : 0;

          return (
            <g key={`wire-${index}`}>
              <path
                data-diag-wire={index}
                d={d}
                fill="none"
                style={{stroke: 'color-mix(in srgb, var(--ink) 32%, transparent)'}}
                strokeWidth="5"
                strokeLinecap="round"
                strokeLinejoin="round"
                pathLength={1}
                strokeDasharray="1"
                strokeDashoffset="1"
              />
              {packetActive ? (
                <path
                  d={d}
                  fill="none"
                  style={{stroke: 'var(--accent)', opacity: packetOpacity}}
                  strokeWidth="9"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  pathLength={1}
                  strokeDasharray="0.14 1"
                  strokeDashoffset={0.14 - phase * 1.14}
                />
              ) : null}
            </g>
          );
        })}
      </svg>

      {resolvedNodes.map(({node, box}, index) => (
        <div
          key={node.id}
          data-diag-node={index}
          style={{
            position: 'absolute',
            left: box.x,
            top: box.y,
            width: box.w,
            height: box.h,
            borderRadius: 28,
            background: 'var(--surface)',
            border: '2px solid var(--line)',
            boxShadow: '0 16px 36px color-mix(in srgb, var(--ink) 12%, transparent)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 14,
            padding: '0 20px',
            boxSizing: 'border-box',
            overflow: 'hidden',
            opacity: 0,
            visibility: 'hidden',
          }}
        >
          <span
            aria-hidden="true"
            style={{
              width: 14,
              height: 14,
              borderRadius: '50%',
              flex: 'none',
              background: 'var(--mascot)',
            }}
          />
          <span
            style={{
              fontSize: 42,
              fontWeight: 700,
              lineHeight: 1.3,
              color: 'var(--ink)',
              whiteSpace: 'nowrap',
            }}
          >
            {node.label}
          </span>
        </div>
      ))}
    </div>
  );
};
