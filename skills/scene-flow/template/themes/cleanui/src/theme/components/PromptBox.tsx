import type {CSSProperties, FC} from 'react';
import {useCurrentFrame, useVideoConfig} from 'remotion';
import {useGsapTimeline} from '@remotion/gsap';
import {useCues} from '../../lib/cue';
import {Icon} from '../kit/icons';
import {bump, show} from '../kit/motion';

export type PromptBoxProps = {
  text: string;
  typeAt: string;
  sendAt?: string;
};

const CHARS_PER_SEC = 22;

export const PromptBox: FC<PromptBoxProps> = ({text, typeAt, sendAt}) => {
  const frame = useCurrentFrame();
  const {width, fps} = useVideoConfig();
  const isWide = width > 1200;
  const t = frame / fps;

  const [rawType, tSend] = useCues([typeAt, sendAt]);
  const tType = rawType ?? 0;

  const ref = useGsapTimeline<HTMLDivElement>(
    ({timeline, selector}) => {
      show(timeline, selector('.sf-pbox'), tType, 0.35, 24);
      if (tSend !== undefined) {
        bump(timeline, selector('.sf-pbox-send'), tSend, 0.86);
      }
    },
    {dependencies: [tType, tSend]},
  );

  // Pure time-driven typewriter with a fixed typing pace
  const chars = Array.from(text);
  let cursor = tType;
  let shownCount = 0;
  for (const ch of chars) {
    cursor += 1 / CHARS_PER_SEC + (ch === ' ' ? 1 / fps : 0);
    if (cursor <= t) {
      shownCount++;
    }
  }
  const typedText = chars.slice(0, shownCount).join('');
  const typingDoneAt = cursor;
  const showCaret =
    t >= tType &&
    (tSend === undefined || t < tSend) &&
    (t < typingDoneAt || Math.floor((t - typingDoneAt) * 2) % 2 === 0);

  const boxStyle: CSSProperties = {
    position: 'absolute',
    left: isWide ? 360 : 130,
    top: isWide ? 240 : 480,
    width: isWide ? 1200 : 640,
    borderRadius: 36,
    background: 'var(--surface)',
    border: '2px solid var(--line)',
    boxShadow: '0 20px 44px color-mix(in srgb, var(--ink) 12%, transparent)',
    overflow: 'hidden',
    boxSizing: 'border-box',
  };

  return (
    <div ref={ref} style={{position: 'absolute', inset: 0}}>
      <div className="sf-pbox" style={boxStyle}>
        <div
          style={{
            padding: isWide ? '48px 52px' : '40px 40px',
            minHeight: isWide ? 200 : 220,
            fontSize: isWide ? 52 : 44,
            fontWeight: 700,
            lineHeight: 1.3,
            color: 'var(--ink)',
            boxSizing: 'border-box',
          }}
        >
          <span>{typedText}</span>
          {showCaret ? (
            <span
              aria-hidden="true"
              style={{
                display: 'inline-block',
                width: 5,
                height: isWide ? 54 : 46,
                marginLeft: 6,
                verticalAlign: 'text-bottom',
                borderRadius: 3,
                background: 'var(--accent)',
              }}
            />
          ) : null}
        </div>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: isWide ? '22px 36px' : '20px 28px',
            background: 'color-mix(in srgb, var(--paper) 70%, var(--surface))',
            borderTop: '2px solid var(--line)',
          }}
        >
          <div style={{display: 'flex', alignItems: 'center', gap: 18}}>
            <div
              style={{
                width: 68,
                height: 68,
                borderRadius: 20,
                background: 'var(--surface)',
                border: '2px solid var(--line)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Icon name="file" style={{width: 34, height: 34}} />
            </div>
            <div
              style={{
                width: 68,
                height: 68,
                borderRadius: 20,
                background: 'var(--surface)',
                border: '2px solid var(--line)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Icon name="sparkles" style={{width: 34, height: 34}} />
            </div>
          </div>
          <div
            className="sf-pbox-send"
            style={{
              width: 80,
              height: 80,
              borderRadius: '50%',
              background: 'var(--accent)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Icon name="send" style={{width: 38, height: 38, stroke: 'var(--on-accent)'}} />
          </div>
        </div>
      </div>
    </div>
  );
};
