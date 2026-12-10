import {AbsoluteFill} from 'remotion';
import {useGsapTimeline} from '@remotion/gsap';
import {useCue} from '../lib/cue';
import {Mascot, Starburst} from '../theme/kit/art';
import {Icon} from '../theme/kit/icons';
import {pop, show} from '../theme/kit/motion';

export function Ch2Scene() {
  const tTitle = useCue('ch2-title');
  const tMascot = useCue('ch2-mascot');
  const tBurst = useCue('ch2-burst');

  const ref = useGsapTimeline<HTMLDivElement>(
    ({timeline, selector}) => {
      show(timeline, selector('#ch2-title'), tTitle, 0.4, 24);
      pop(timeline, selector('#ch2-mascot'), tMascot, 0.5);
      pop(timeline, selector('#ch2-burst'), tBurst, 0.5);
    },
    {dependencies: [tTitle, tMascot, tBurst]},
  );

  return (
    <AbsoluteFill ref={ref}>
      <div className="wrap" id="w-ch2">
        <div className="num" style={{top: 450}}>
          02
        </div>
        <div className="tile big" style={{left: 380, top: 750}}>
          <Icon name="search" />
        </div>
        <div className="h1 chap" id="ch2-title" style={{top: 600}}>
          <span className="bot">Kiểm tra</span>
        </div>
        <Starburst
          id="ch2-burst"
          style={{left: 780, top: 480, width: 240, height: 240, transform: 'rotate(30deg)'}}
        />
        <Mascot id="ch2-mascot" style={{left: 760, top: 1230}} />
      </div>
    </AbsoluteFill>
  );
}
