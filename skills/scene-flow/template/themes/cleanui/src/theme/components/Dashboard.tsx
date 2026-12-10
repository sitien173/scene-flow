import type {CSSProperties, FC} from 'react';
import {useVideoConfig} from 'remotion';
import {useGsapTimeline} from '@remotion/gsap';
import {useCues} from '../../lib/cue';
import {show} from '../kit/motion';

export type DashboardPanel = {
  title: string;
  value: string;
  at: string;
};

export type DashboardProps = {
  panels: DashboardPanel[];
};

export const Dashboard: FC<DashboardProps> = ({panels}) => {
  const {width} = useVideoConfig();
  const isWide = width > 1200;

  const times = useCues(panels.map((panel) => panel.at));

  const ref = useGsapTimeline<HTMLDivElement>(
    ({timeline, selector}) => {
      times.forEach((time, index) => {
        if (time !== undefined) {
          show(timeline, selector(`[data-dash-panel="${index}"]`), time, 0.4, 28);
        }
      });
    },
    {dependencies: [...times]},
  );

  const cols = isWide ? Math.min(Math.max(panels.length, 1), 3) : 1;
  const gridStyle: CSSProperties = {
    position: 'absolute',
    left: isWide ? 220 : 130,
    top: isWide ? 240 : 470,
    width: isWide ? 1480 : 640,
    display: 'grid',
    gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
    gap: isWide ? 32 : 24,
    boxSizing: 'border-box',
  };

  return (
    <div ref={ref} style={{position: 'absolute', inset: 0}}>
      <div className="sf-dashboard" style={gridStyle}>
        {panels.map((panel, index) => (
          <div
            key={`${panel.at}-${index}`}
            data-dash-panel={index}
            style={{
              padding: isWide ? '36px 36px' : '24px 32px',
              borderRadius: 32,
              background: 'var(--surface)',
              border: '2px solid var(--line)',
              boxShadow: '0 18px 40px color-mix(in srgb, var(--ink) 12%, transparent)',
              display: 'flex',
              flexDirection: 'column',
              gap: 14,
              boxSizing: 'border-box',
              opacity: 0,
              visibility: 'hidden',
            }}
          >
            <div
              style={{
                width: 56,
                height: 8,
                borderRadius: 4,
                background: index % 2 === 0 ? 'var(--accent)' : 'var(--mascot)',
              }}
            />
            <div
              style={{
                fontSize: 40,
                fontWeight: 600,
                lineHeight: 1.3,
                color: 'var(--ink)',
              }}
            >
              {panel.title}
            </div>
            <div
              style={{
                fontSize: isWide ? 68 : 58,
                fontWeight: 800,
                lineHeight: 1.3,
                fontVariantNumeric: 'tabular-nums',
                color: 'var(--ink)',
              }}
            >
              {panel.value}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
