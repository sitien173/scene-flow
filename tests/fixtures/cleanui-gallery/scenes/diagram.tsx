import {AbsoluteFill} from 'remotion';
import {Diagram} from '../theme/components';

export function DiagramScene() {
  return (
    <AbsoluteFill>
      <div className="wrap" id="w-diagram">
        <Diagram
          nodes={[
            {id: 'src', label: 'Nguồn', x: 0.2, y: 0.2, at: 'diagram-src'},
            {id: 'hub', label: 'Xử lý', x: 0.5, y: 0.5, at: 'diagram-hub'},
            {id: 'out', label: 'Báo cáo', x: 0.8, y: 0.8, at: 'diagram-out'},
          ]}
          wires={[
            {from: 'src', to: 'hub', at: 'diagram-wire', packetAt: 'diagram-pkt'},
            {from: 'hub', to: 'out', at: 'diagram-wire', packetAt: 'diagram-pkt'},
          ]}
        />
      </div>
    </AbsoluteFill>
  );
}
