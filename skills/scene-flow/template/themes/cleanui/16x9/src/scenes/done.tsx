import {AbsoluteFill} from 'remotion';
import {useGsapTimeline} from '@remotion/gsap';
import {useCue} from '../lib/cue';
import {Icon} from '../theme/kit/icons';
import {pop} from '../theme/kit/motion';

export function DoneScene() {
  const tFile = useCue('done-file');
  const tGlyph = useCue('done-glyph');
  const tTerm = useCue('done-term');

  const ref = useGsapTimeline<HTMLDivElement>(
    ({timeline, selector}) => {
      pop(timeline, selector('#done-file'), tFile, 0.5);
      pop(timeline, selector('#done-glyph'), tGlyph, 0.5);
      timeline.fromTo(
        selector('#done-glyph circle'),
        {strokeDashoffset: 0},
        {strokeDashoffset: -38, duration: 0.8, ease: 'none'},
        tGlyph,
      );
      timeline.fromTo(
        selector('#done-term'),
        {xPercent: -10, autoAlpha: 0, filter: 'blur(8px)'},
        {xPercent: 0, autoAlpha: 1, filter: 'blur(0px)', duration: 0.53, ease: 'power3.out'},
        tTerm,
      );
    },
    {dependencies: [tFile, tGlyph, tTerm]},
  );

  return (
    <AbsoluteFill ref={ref}>
      <div className="wrap" id="w-done">
        <div className="tile big" id="done-file" style={{left: 420, top: 220}}>
          <Icon name="file" />
        </div>
        <div className="glyph" id="done-glyph" style={{left: 790, top: 305}}>
          <svg className="ring" viewBox="0 0 150 150" aria-hidden="true">
            <circle
              cx="75"
              cy="75"
              r="70"
              fill="none"
              style={{stroke: 'var(--ink)'}}
              strokeWidth="4"
              strokeDasharray="10 9"
              strokeLinecap="round"
            />
          </svg>
          <Icon name="download" />
        </div>
        <div className="term" id="done-term" style={{left: 1000, top: 250, width: 760}}>
          <span className="dim">$</span> save --output
          <br />
          saved output.md
        </div>
      </div>
    </AbsoluteFill>
  );
}
