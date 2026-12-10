import {AbsoluteFill} from 'remotion';
import {ChatApp} from '../theme/components';

export function ChatScene() {
  return (
    <AbsoluteFill>
      <div className="wrap" id="w-chat">
        <ChatApp
          fileAt="chat-file"
          messages={[
            {from: 'user', text: 'Tóm tắt 3 ý chính giúp mình', at: 'chat-user'},
            {from: 'ai', text: 'Đã xong 3 ý chính từ báo cáo', at: 'chat-ai'},
          ]}
        />
      </div>
    </AbsoluteFill>
  );
}
