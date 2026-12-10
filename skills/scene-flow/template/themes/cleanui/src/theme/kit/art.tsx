import type {CSSProperties, FC} from 'react';
import {Img, OffthreadVideo, staticFile} from 'remotion';
import {useGsapTimeline} from '@remotion/gsap';
import {manifest} from '../../lib/manifest';
import {toFrames} from '../../lib/time';
import {Icon, type IconName} from './icons';

export const Mascot: FC<{id?: string; className?: string; style?: CSSProperties}> = ({
  id,
  className = 'mascot',
  style,
}) => (
  <svg id={id} className={className} viewBox="0 0 200 200" aria-hidden="true" style={style}>
    <rect x="20" y="20" width="160" height="160" rx="52" ry="52" style={{fill: 'var(--mascot)'}} />
    <circle cx="72" cy="94" r="13" style={{fill: 'var(--face)'}} />
    <circle cx="128" cy="94" r="13" style={{fill: 'var(--face)'}} />
    <path
      d="M80 130 Q100 146 120 130"
      style={{fill: 'none', stroke: 'var(--face)', strokeWidth: 8, strokeLinecap: 'round'}}
    />
  </svg>
);

export const Starburst: FC<{id?: string; className?: string; style?: CSSProperties}> = ({
  id,
  className = 'burst',
  style,
}) => (
  <svg id={id} className={className} viewBox="0 0 200 200" aria-hidden="true" style={style}>
    <g style={{fill: 'var(--accent)'}}>
      <rect x="82" y="8" width="36" height="184" rx="18" ry="18" />
      <rect x="82" y="8" width="36" height="184" rx="18" ry="18" transform="rotate(60 100 100)" />
      <rect x="82" y="8" width="36" height="184" rx="18" ry="18" transform="rotate(120 100 100)" />
    </g>
  </svg>
);

type MediaEntry = [string, number | null];

export const MediaCard: FC<{sceneId: string; style?: CSSProperties}> = ({sceneId, style}) => {
  const themeMedia = (manifest.theme.media ?? {}) as Record<string, MediaEntry>;
  const entry = themeMedia[sceneId];
  const ref = useGsapTimeline<HTMLDivElement>(
    ({timeline, selector}) => {
      const target = selector('.media');
      if (target.length) {
        timeline.fromTo(
          target,
          {x: 260, rotation: 6, scale: 1.06, filter: 'blur(10px)', transformOrigin: '50% 50%'},
          {
            x: 0,
            rotation: 0,
            scale: 1,
            filter: 'blur(0px)',
            transformOrigin: '50% 50%',
            duration: 0.53,
            ease: 'power3.out',
          },
          0,
        );
      }
    },
    {dependencies: [sceneId]},
  );

  if (!entry) {
    return null;
  }
  const [rawPath, startFrom] = entry;
  const src = staticFile(rawPath.replace(/^assets\//, ''));

  return (
    <div ref={ref} style={{position: 'absolute', inset: 0}}>
      {startFrom === null ? (
        <Img id={`m-${sceneId}`} className="media" src={src} alt="" style={style} />
      ) : (
        <OffthreadVideo
          id={`m-${sceneId}`}
          className="media"
          src={src}
          muted
          startFrom={toFrames(startFrom, manifest.fps)}
          style={style}
        />
      )}
    </div>
  );
};

export const StepTracker: FC<{
  steps: IconName[];
  activeIndex: number;
  style?: CSSProperties;
}> = ({steps, activeIndex, style}) => (
  <div className="tracker" style={style}>
    {steps.map((icon, index) => {
      const state = index < activeIndex ? 'done' : index === activeIndex ? 'active' : 'idle';
      return (
        <div key={`${icon}-${index}`} className={`tracker-slot tracker-${state}`}>
          <Icon name={icon} className="ico" />
          {state === 'done' && (
            <span className="tracker-badge" aria-hidden="true">
              <Icon name="check" className="ico" />
            </span>
          )}
        </div>
      );
    })}
  </div>
);
