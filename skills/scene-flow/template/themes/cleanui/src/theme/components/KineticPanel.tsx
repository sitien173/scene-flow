import type {CSSProperties, FC} from 'react';
import {useCurrentFrame, useVideoConfig} from 'remotion';
import {useGsapTimeline} from '@remotion/gsap';
import {useCues} from '../../lib/cue';
import {gone, show} from '../kit/motion';

const FADE_OUT = 0.3;

export type KineticLine = {
  text: string;
  at: string;
};

export type KineticPanelProps = {
  lines: KineticLine[];
  inAt: string;
  outAt: string;
};

export const KineticPanel: FC<KineticPanelProps> = ({lines, inAt, outAt}) => {
  const frame = useCurrentFrame();
  const {width, fps} = useVideoConfig();
  const isWide = width > 1200;
  const t = frame / fps;

  const [rawIn, rawOut, ...lineTimes] = useCues([inAt, outAt, ...lines.map((line) => line.at)]);
  const tIn = rawIn ?? 0;
  const tOut = rawOut ?? 0;

  const ref = useGsapTimeline<HTMLDivElement>(
    ({timeline, selector}) => {
      show(timeline, selector('.sf-kinetic'), tIn, 0.35, 30);
      lineTimes.forEach((time, index) => {
        if (time !== undefined) {
          show(timeline, selector(`[data-kin-line="${index}"]`), time, 0.35, 24);
        }
      });
      gone(timeline, selector('.sf-kinetic'), tOut, FADE_OUT);
    },
    {dependencies: [tIn, tOut, ...lineTimes]},
  );

  // Hide the cleanui caption layer while the dark kinetic panel is active so the
  // panel's own kinetic lines remain the sole spoken text on screen.
  const panelActive = t >= tIn && t < tOut + FADE_OUT;

  const panelStyle: CSSProperties = {
    position: 'absolute',
    left: isWide ? 200 : 120,
    top: isWide ? 100 : 340,
    width: isWide ? 1520 : 660,
    height: isWide ? 760 : 840,
    borderRadius: 40,
    background: 'var(--term)',
    boxShadow: '0 24px 56px color-mix(in srgb, var(--ink) 28%, transparent)',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: isWide ? 32 : 28,
    padding: isWide ? '48px 80px' : '48px 40px',
    boxSizing: 'border-box',
    opacity: 0,
    visibility: 'hidden',
  };

  return (
    <div ref={ref} style={{position: 'absolute', inset: 0}}>
      {panelActive ? <style>{'#kara { visibility: hidden; }'}</style> : null}
      <div className="sf-kinetic" style={panelStyle}>
        <div
          aria-hidden="true"
          style={{
            width: 84,
            height: 6,
            borderRadius: 3,
            background: 'var(--accent)',
          }}
        />
        {lines.map((line, index) => (
          <div
            key={`${line.at}-${index}`}
            data-kin-line={index}
            style={{
              fontSize: isWide ? 72 : 56,
              fontWeight: 800,
              lineHeight: 1.3,
              textAlign: 'center',
              color: 'var(--on-ink)',
              opacity: 0,
              visibility: 'hidden',
            }}
          >
            {line.text}
          </div>
        ))}
      </div>
    </div>
  );
};
