import {AbsoluteFill} from 'remotion';
import {KineticPanel} from '../theme/components';

export function KineticScene() {
  return (
    <AbsoluteFill>
      <div className="wrap" id="w-kinetic">
        <KineticPanel
          inAt="kinetic-in"
          outAt="kinetic-out"
          lines={[
            {text: 'Một quy trình gọn', at: 'kinetic-l1'},
            {text: 'Kết quả rõ ràng', at: 'kinetic-l2'},
          ]}
        />
      </div>
    </AbsoluteFill>
  );
}
