import type {CSSProperties, FC} from 'react';
import {useCurrentFrame, useVideoConfig} from 'remotion';
import {useGsapTimeline} from '@remotion/gsap';
import {useCue} from '../../lib/cue';
import {Icon} from '../kit/icons';
import {fill, pop} from '../kit/motion';

export type CounterRingProps = {
  from: number;
  to: number;
  at: string;
  dur?: number;
  label?: string;
  max?: number;
  unit?: string;
};

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

export const CounterRing: FC<CounterRingProps> = ({
  from,
  to,
  at,
  dur = 0.93,
  label,
  max = 100,
  unit = '%',
}) => {
  const frame = useCurrentFrame();
  const {width, fps} = useVideoConfig();
  const isWide = width > 1200;
  const t = frame / fps;

  const tAt = useCue(at);
  const startFrac = max <= 0 ? 0 : clamp01(from / max);
  const endFrac = max <= 0 ? 0 : clamp01(to / max);

  const ref = useGsapTimeline<HTMLDivElement>(
    ({timeline, selector}) => {
      fill(timeline, selector('.sf-ring-arc'), tAt, startFrac, endFrac, dur);
      pop(timeline, selector('.sf-ring-ok'), tAt + dur, 0.35, 0.4);
    },
    {dependencies: [tAt, dur, startFrac, endFrac]},
  );

  const p = dur > 0 ? clamp01((t - tAt) / dur) : t >= tAt ? 1 : 0;
  const easeOut = 1 - (1 - p) ** 3;
  const value = Math.round(from + (to - from) * easeOut);

  const ringSize = isWide ? 320 : 280;
  const cardStyle: CSSProperties = {
    position: 'absolute',
    left: isWide ? 660 : 190,
    top: isWide ? 180 : 480,
    width: isWide ? 600 : 520,
    padding: isWide ? '48px 40px' : '44px 36px',
    borderRadius: 44,
    background: 'var(--surface)',
    border: '2px solid var(--line)',
    boxShadow: '0 20px 44px color-mix(in srgb, var(--ink) 12%, transparent)',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: 28,
    boxSizing: 'border-box',
  };

  return (
    <div ref={ref} style={{position: 'absolute', inset: 0}}>
      <div className="sf-counter-ring" style={cardStyle}>
        <div
          style={{
            position: 'relative',
            width: ringSize,
            height: ringSize,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <svg
            viewBox="0 0 200 200"
            width={ringSize}
            height={ringSize}
            style={{position: 'absolute', inset: 0, transform: 'rotate(-90deg)'}}
            aria-hidden="true"
          >
            <circle
              cx="100"
              cy="100"
              r="82"
              fill="none"
              style={{stroke: 'var(--line)'}}
              strokeWidth="16"
            />
            <circle
              className="sf-ring-arc"
              cx="100"
              cy="100"
              r="82"
              fill="none"
              style={{stroke: 'var(--accent)'}}
              strokeWidth="16"
              strokeLinecap="round"
              pathLength={1}
              strokeDasharray="1 1"
              strokeDashoffset={1 - startFrac}
            />
          </svg>
          <div
            style={{
              fontSize: isWide ? 84 : 76,
              fontWeight: 800,
              lineHeight: 1.3,
              fontVariantNumeric: 'tabular-nums',
              color: 'var(--ink)',
            }}
          >
            {value}
            {unit}
          </div>
          <div
            className="sf-ring-ok"
            style={{
              position: 'absolute',
              right: 8,
              top: 8,
              width: 64,
              height: 64,
              borderRadius: '50%',
              background: 'var(--mascot)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              opacity: 0,
              visibility: 'hidden',
            }}
          >
            <Icon
              name="check"
              style={{width: 34, height: 34, stroke: 'var(--on-accent)', strokeWidth: 3}}
            />
          </div>
        </div>
        {label ? (
          <div
            style={{
              fontSize: 44,
              fontWeight: 700,
              lineHeight: 1.3,
              color: 'var(--ink)',
              textAlign: 'center',
            }}
          >
            {label}
          </div>
        ) : null}
      </div>
    </div>
  );
};
