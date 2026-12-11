import {AbsoluteFill} from 'remotion';
import {Checklist} from '../theme/components';

export function ChecklistScene() {
  return (
    <AbsoluteFill>
      <div className="wrap" id="w-checklist">
        <Checklist
          items={[
            {text: 'Kiểm tra số liệu', at: 'checklist-a'},
            {text: 'Rà lỗi logic', at: 'checklist-b'},
            {text: 'Bổ sung thiếu sót', at: 'checklist-c'},
          ]}
        />
      </div>
    </AbsoluteFill>
  );
}
