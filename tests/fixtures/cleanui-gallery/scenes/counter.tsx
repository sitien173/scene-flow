import {AbsoluteFill} from 'remotion';
import {CounterRing} from '../theme/components';

export function CounterScene() {
  return (
    <AbsoluteFill>
      <div className="wrap" id="w-counter">
        <CounterRing from={26} to={100} at="counter-run" label="Hoàn thành" />
      </div>
    </AbsoluteFill>
  );
}
