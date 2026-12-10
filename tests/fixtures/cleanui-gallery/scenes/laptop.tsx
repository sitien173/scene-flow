import {AbsoluteFill} from 'remotion';
import {LaptopFrame} from '../theme/components';

export function LaptopScene() {
  return (
    <AbsoluteFill>
      <div className="wrap" id="w-laptop">
        <LaptopFrame at="laptop-show">
          <div className="h1" style={{position: 'static'}}>
            <span className="top">Không gian</span>
            <span className="bot">làm việc</span>
          </div>
        </LaptopFrame>
      </div>
    </AbsoluteFill>
  );
}
