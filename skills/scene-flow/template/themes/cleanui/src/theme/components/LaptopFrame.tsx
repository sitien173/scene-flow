import type {CSSProperties, FC, ReactNode} from 'react';
import {useVideoConfig} from 'remotion';
import {useGsapTimeline} from '@remotion/gsap';
import {useCue} from '../../lib/cue';
import {show} from '../kit/motion';

export type LaptopFrameProps = {
  at: string;
  children: ReactNode;
};

export const LaptopFrame: FC<LaptopFrameProps> = ({at, children}) => {
  const {width} = useVideoConfig();
  const isWide = width > 1200;
  const tAt = useCue(at);

  const ref = useGsapTimeline<HTMLDivElement>(
    ({timeline, selector}) => {
      show(timeline, selector('.sf-laptop'), tAt, 0.45, 32);
    },
    {dependencies: [tAt]},
  );

  const frameWidth = isWide ? 1240 : 640;
  const wrapStyle: CSSProperties = {
    position: 'absolute',
    left: isWide ? 340 : 130,
    top: isWide ? 120 : 470,
    width: frameWidth,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    opacity: 0,
    visibility: 'hidden',
  };

  return (
    <div ref={ref} style={{position: 'absolute', inset: 0}}>
      <div className="sf-laptop" style={wrapStyle}>
        <div
          style={{
            width: '92%',
            borderRadius: '28px 28px 10px 10px',
            background: 'var(--term)',
            border: '4px solid color-mix(in srgb, var(--ink) 25%, var(--line))',
            padding: isWide ? '26px 24px 22px' : '22px 18px 18px',
            boxShadow: '0 24px 48px color-mix(in srgb, var(--ink) 18%, transparent)',
            boxSizing: 'border-box',
            position: 'relative',
          }}
        >
          <div
            aria-hidden="true"
            style={{
              position: 'absolute',
              top: 9,
              left: '50%',
              transform: 'translateX(-50%)',
              width: 10,
              height: 10,
              borderRadius: '50%',
              background: 'var(--term-dim)',
            }}
          />
          <div
            style={{
              width: '100%',
              minHeight: isWide ? 520 : 380,
              borderRadius: 14,
              background: 'var(--surface)',
              padding: isWide ? 36 : 26,
              boxSizing: 'border-box',
              color: 'var(--ink)',
            }}
          >
            {children}
          </div>
        </div>
        <div
          aria-hidden="true"
          style={{
            width: '100%',
            height: 24,
            borderRadius: '4px 4px 18px 18px',
            background: 'var(--line)',
            boxShadow: '0 14px 28px color-mix(in srgb, var(--ink) 16%, transparent)',
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'flex-start',
          }}
        >
          <div
            style={{
              width: isWide ? 140 : 96,
              height: 7,
              borderRadius: '0 0 6px 6px',
              background: 'color-mix(in srgb, var(--ink) 24%, var(--line))',
            }}
          />
        </div>
      </div>
    </div>
  );
};
