import {AbsoluteFill} from 'remotion';
import {PromptBox} from '../theme/components';

export function PromptScene() {
  return (
    <AbsoluteFill>
      <div className="wrap" id="w-prompt">
        <PromptBox
          text="Tạo kế hoạch bài viết ngắn gọn"
          typeAt="prompt-type"
          sendAt="prompt-send"
        />
      </div>
    </AbsoluteFill>
  );
}
