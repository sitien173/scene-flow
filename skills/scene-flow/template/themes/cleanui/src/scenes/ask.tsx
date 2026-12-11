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
        <div className="crow low" style={{top: 580}}>
          <div className="cslot">
            <div className="logo logo-claude">
              <ProductMark brand="claude" />
            </div>
            <div className="name clabel">Claude</div>
          </div>
          <div className="cslot">
            <div className="logo logo-openai">
              <ProductMark brand="openai" />
            </div>
            <div className="name clabel">ChatGPT</div>
          </div>
        </div>
        <div className="send-big" id="ask-send" style={{left: 460, top: 1000}}>
          <Icon name="send" />
        </div>
        <div className="sphere" id="ask-sphere" style={{left: 770, top: 1290}} />
      </div>
    </AbsoluteFill>
  );
}
