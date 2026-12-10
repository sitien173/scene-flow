import {AbsoluteFill} from 'remotion';
import {useGsapTimeline} from '@remotion/gsap';
import {useCue} from '../lib/cue';
import {Icon, ProductMark} from '../theme/kit/icons';
import {bump} from '../theme/kit/motion';

export function DraftScene() {
  const tSend = useCue('draft-send');

  const ref = useGsapTimeline<HTMLDivElement>(
    ({timeline, selector}) => {
      bump(timeline, selector('#draft-send'), tSend, 0.86);
    },
    {dependencies: [tSend]},
  );

  return (
    <AbsoluteFill ref={ref}>
      <div className="wrap" id="w-draft">
        <div className="chat" style={{top: 452}}>
          <div className="chat-head">
            <span className="chat-mini">
              <ProductMark brand="claude" />
            </span>
            Claude
          </div>
          <div className="chat-body">Mở bài · Thân bài · Kết luận</div>
          <div className="send" id="draft-send">
            <Icon name="send" />
          </div>
        </div>
        <div className="shot low" style={{top: 872}} />
      </div>
    </AbsoluteFill>
  );
}
