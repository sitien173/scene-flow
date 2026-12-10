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
        <div className="num" style={{left: 560, top: 250}}>
          02
        </div>
        <div className="tile big" style={{left: 800, top: 200}}>
          <Icon name="search" />
        </div>
        <div className="h1 chap" id="ch2-title" style={{top: 590}}>
          <span className="bot">Kiểm tra lại</span>
        </div>
        <Starburst
          id="ch2-burst"
          style={{left: 1150, top: 140, width: 240, height: 240, transform: 'rotate(30deg)'}}
        />
        <Mascot id="ch2-mascot" style={{left: 1420, top: 560}} />
      </div>
    </AbsoluteFill>
  );
}
