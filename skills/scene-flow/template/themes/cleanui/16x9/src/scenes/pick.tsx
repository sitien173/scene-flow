import {AbsoluteFill} from 'remotion';
import {useGsapTimeline} from '@remotion/gsap';
import {useCue} from '../lib/cue';
import {Starburst} from '../theme/kit/art';
import {ProductMark} from '../theme/kit/icons';
import {bump, draw, pop} from '../theme/kit/motion';

export function PickScene() {
  const tPick = useCue('pick-pick');
  const tNumber = useCue('pick-number');
  const tLeader = useCue('pick-leader');

  const ref = useGsapTimeline<HTMLDivElement>(
    ({timeline, selector}) => {
      bump(timeline, selector('#pick-claude'), tPick, 1.08);
      timeline.to(selector('#pick-gpt'), {autoAlpha: 0.35, duration: 0.3, ease: 'power1.out'}, tPick);
      pop(timeline, selector('#pick-burst'), tNumber, 0.5);
      pop(timeline, selector('#pick-number'), tNumber, 0.5);
      timeline.fromTo(
        selector('#pick-leader'),
        {autoAlpha: 0},
        {autoAlpha: 1, duration: 0.1, ease: 'none'},
        tLeader,
      );
      draw(timeline, selector('#pick-draw'), tLeader, 0.43);
      pop(timeline, selector('#pick-label'), tLeader, 0.4, 0.8);
    },
    {dependencies: [tPick, tNumber, tLeader]},
  );

  return (
    <AbsoluteFill ref={ref}>
      <div className="wrap" id="w-pick">
        <div className="logo logo-claude" id="pick-claude" style={{left: 620, top: 180}}>
          <ProductMark brand="claude" />
        </div>
        <div className="logo logo-openai" id="pick-gpt" style={{left: 1116, top: 180}}>
          <ProductMark brand="openai" />
        </div>
        <div className="name" style={{left: 562, top: 390}}>
          Claude
        </div>
        <div className="name" style={{left: 1058, top: 390}}>
          ChatGPT
        </div>
        <Starburst
          id="pick-burst"
          style={{left: 810, top: 520, width: 300, height: 300, transform: 'rotate(15deg)'}}
        />
        <div className="callnum" id="pick-number" style={{left: 810, top: 592}}>
          2
        </div>
        <svg className="leader" id="pick-leader" viewBox="0 0 1920 1080" aria-hidden="true" style={{visibility: 'hidden'}}>
          <defs>
            <mask id="pick-mask" maskUnits="userSpaceOnUse" x="0" y="0" width="1920" height="1080">
              <path
                id="pick-draw"
                d="M590 670 Q700 670 780 610"
                fill="none"
                stroke="white"
                strokeWidth="14"
                strokeLinecap="round"
                pathLength={1}
                strokeDasharray="1"
                strokeDashoffset="1"
              />
            </mask>
          </defs>
          <path
            d="M590 670 Q700 670 780 610"
            fill="none"
            style={{stroke: 'var(--ink)'}}
            strokeWidth="5"
            strokeDasharray="14 12"
            mask="url(#pick-mask)"
          />
          <circle cx="590" cy="670" r="9" style={{fill: 'var(--ink)'}} />
          <circle cx="780" cy="610" r="9" style={{fill: 'var(--ink)'}} />
        </svg>
        <div className="label" id="pick-label" style={{left: 360, top: 631, visibility: 'hidden'}}>
          Claude
        </div>
      </div>
    </AbsoluteFill>
  );
}
