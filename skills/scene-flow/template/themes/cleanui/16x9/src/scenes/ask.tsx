import {AbsoluteFill} from 'remotion';
import {useGsapTimeline} from '@remotion/gsap';
import {useCue} from '../lib/cue';
import {Icon, ProductMark} from '../theme/kit/icons';
import {bump, pop} from '../theme/kit/motion';

export function AskScene() {
  const tSphere = useCue('ask-sphere');
  const tSend = useCue('ask-send');

  const ref = useGsapTimeline<HTMLDivElement>(
    ({timeline, selector}) => {
      pop(timeline, selector('#ask-sphere'), tSphere, 0.6, 0.6);
      bump(timeline, selector('#ask-send'), tSend, 0.86);
    },
    {dependencies: [tSphere, tSend]},
  );

  return (
    <AbsoluteFill ref={ref}>
      <div className="wrap" id="w-ask">
        <div className="logo logo-claude" style={{left: 620, top: 160}}>
          <ProductMark brand="claude" />
        </div>
        <div className="logo logo-openai" style={{left: 1116, top: 160}}>
          <ProductMark brand="openai" />
        </div>
        <div className="name" style={{left: 562, top: 370}}>
          Claude
        </div>
        <div className="name" style={{left: 1058, top: 370}}>
          ChatGPT
        </div>
        <div className="send-big" id="ask-send" style={{left: 880, top: 500}}>
          <Icon name="send" />
        </div>
        <div className="sphere" id="ask-sphere" style={{left: 1240, top: 560}} />
      </div>
    </AbsoluteFill>
  );
}
