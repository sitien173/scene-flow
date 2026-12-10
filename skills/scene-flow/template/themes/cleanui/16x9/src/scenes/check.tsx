import {AbsoluteFill} from 'remotion';
import {useGsapTimeline} from '@remotion/gsap';
import {useCue} from '../lib/cue';
import {ProductMark} from '../theme/kit/icons';
import {pop} from '../theme/kit/motion';

export function CheckScene() {
  const tChip = useCue('check-chip');

  const ref = useGsapTimeline<HTMLDivElement>(
    ({timeline, selector}) => {
      pop(timeline, selector('#check-logic'), tChip, 0.45);
    },
    {dependencies: [tChip]},
  );

  return (
    <AbsoluteFill ref={ref}>
      <div className="wrap" id="w-check">
        <div className="logo logo-openai" style={{left: 560, top: 300}}>
          <ProductMark brand="openai" />
        </div>
        <div className="name" style={{left: 502, top: 510}}>
          ChatGPT
        </div>
        <div className="chip" style={{left: 1060, top: 330}}>
          <span className="box" />
          Số liệu
        </div>
        <div className="chip" id="check-logic" style={{left: 1060, top: 420}}>
          <span className="box" />
          Lỗi logic
        </div>
        <div className="chip" style={{left: 1060, top: 510}}>
          <span className="box" />
          Thiếu sót
        </div>
      </div>
    </AbsoluteFill>
  );
}
