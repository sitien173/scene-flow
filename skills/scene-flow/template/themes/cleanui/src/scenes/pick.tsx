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
        <div className="crow low" style={{top: 700}}>
          <div className="cslot">
            <div className="logo logo-claude" id="pick-claude">
              <ProductMark brand="claude" />
            </div>
            <div className="name clabel">Claude</div>
          </div>
          <div className="cslot">
            <div className="logo logo-openai" id="pick-gpt">
              <ProductMark brand="openai" />
            </div>
            <div className="name clabel">ChatGPT</div>
          </div>
        </div>
        <Starburst
          id="pick-burst"
          style={{left: 430, top: 940, width: 300, height: 300, transform: 'rotate(15deg)'}}
        />
        <div className="callnum" id="pick-number" style={{left: 430, top: 1012}}>
          2
        </div>
        <svg className="leader" id="pick-leader" viewBox="0 0 1080 1920" aria-hidden="true" style={{visibility: 'hidden'}}>
          <defs>
            <mask id="pick-mask" maskUnits="userSpaceOnUse" x="0" y="0" width="1080" height="1920">
              <path
                id="pick-draw"
                d="M390 1199 Q425 1199 440 1130"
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
            d="M390 1199 Q425 1199 440 1130"
            fill="none"
            style={{stroke: 'var(--ink)'}}
            strokeWidth="5"
            strokeDasharray="14 12"
            mask="url(#pick-mask)"
          />
          <circle cx="390" cy="1199" r="9" style={{fill: 'var(--ink)'}} />
          <circle cx="440" cy="1130" r="9" style={{fill: 'var(--ink)'}} />
        </svg>
        <div className="label" id="pick-label" style={{left: 160, top: 1160, visibility: 'hidden'}}>
          Claude
        </div>
      </div>
    </AbsoluteFill>
  );
}
