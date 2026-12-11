import type {CSSProperties, FC} from 'react';
import {useVideoConfig} from 'remotion';
import {useGsapTimeline} from '@remotion/gsap';
import {useCues} from '../../lib/cue';
import {Icon} from '../kit/icons';
import {pop, show} from '../kit/motion';

export type ChecklistItem = {
  text: string;
  at: string;
};

export type ChecklistProps = {
  items: ChecklistItem[];
};

export const Checklist: FC<ChecklistProps> = ({items}) => {
  const {width} = useVideoConfig();
  const isWide = width > 1200;

  const times = useCues(items.map((item) => item.at));

  const ref = useGsapTimeline<HTMLDivElement>(
    ({timeline, selector}) => {
      times.forEach((time, index) => {
        if (time !== undefined) {
          show(timeline, selector(`[data-cl-row="${index}"]`), time, 0.35, 18);
          pop(timeline, selector(`[data-cl-tick="${index}"]`), time + 0.08, 0.35, 0.4);
        }
      });
    },
    {dependencies: [...times]},
  );

  const cardStyle: CSSProperties = {
    position: 'absolute',
    left: isWide ? 420 : 130,
    top: isWide ? 180 : 480,
    width: isWide ? 1080 : 640,
    padding: isWide ? '36px 44px' : '32px 32px',
    borderRadius: 36,
    background: 'var(--surface)',
    border: '2px solid var(--line)',
    boxShadow: '0 20px 44px color-mix(in srgb, var(--ink) 12%, transparent)',
    display: 'flex',
    flexDirection: 'column',
    gap: 24,
    boxSizing: 'border-box',
  };

  return (
    <div ref={ref} style={{position: 'absolute', inset: 0}}>
      <div className="sf-checklist" style={cardStyle}>
        {items.map((item, index) => (
          <div
            key={`${item.at}-${index}`}
            data-cl-row={index}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 22,
              padding: '16px 24px',
              borderRadius: 24,
              background: 'var(--paper)',
              opacity: 0,
              visibility: 'hidden',
            }}
          >
            <div
              style={{
                position: 'relative',
                width: 48,
                height: 48,
                flex: 'none',
                borderRadius: 14,
                border: '3px solid var(--line)',
                background: 'var(--surface)',
                boxSizing: 'border-box',
              }}
            >
              <div
                data-cl-tick={index}
                style={{
                  position: 'absolute',
                  inset: -3,
                  borderRadius: 14,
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
                  style={{width: 30, height: 30, stroke: 'var(--on-accent)', strokeWidth: 3}}
                />
              </div>
            </div>
            <div
              style={{
                fontSize: 44,
                fontWeight: 600,
                lineHeight: 1.3,
                color: 'var(--ink)',
              }}
            >
              {item.text}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
