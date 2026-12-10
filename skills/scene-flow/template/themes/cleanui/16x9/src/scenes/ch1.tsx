import {AbsoluteFill} from 'remotion';
import {useGsapTimeline} from '@remotion/gsap';
import {useCue} from '../lib/cue';
import {Mascot, Starburst} from '../theme/kit/art';
import {Icon} from '../theme/kit/icons';
import {pop, show} from '../theme/kit/motion';

export function Ch1Scene() {
  const tTitle = useCue('ch1-title');
  const tMascot = useCue('ch1-mascot');
  const tBurst = useCue('ch1-burst');

  const ref = useGsapTimeline<HTMLDivElement>(
    ({timeline, selector}) => {
      show(timeline, selector('#ch1-title'), tTitle, 0.4, 24);
      pop(timeline, selector('#ch1-mascot'), tMascot, 0.5);
      pop(timeline, selector('#ch1-burst'), tBurst, 0.5);
    },
    {dependencies: [tTitle, tMascot, tBurst]},
  );

  return (
    <AbsoluteFill ref={ref}>
      <div className="wrap" id="w-ch1">
        <div className="num" style={{left: 560, top: 250}}>
          01
        </div>
        <div className="tile big" style={{left: 800, top: 200}}>
          <Icon name="sparkles" />
        </div>
        <div className="h1 chap" id="ch1-title" style={{top: 590}}>
          <span className="bot">Viết bản nháp</span>
        </div>
        <Starburst id="ch1-burst" style={{left: 1180, top: 170}} />
        <Mascot id="ch1-mascot" style={{left: 1420, top: 560}} />
      </div>
    </AbsoluteFill>
  );
}
