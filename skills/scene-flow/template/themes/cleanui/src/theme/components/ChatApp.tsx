import type {CSSProperties, FC} from 'react';
import {useVideoConfig} from 'remotion';
import {useGsapTimeline} from '@remotion/gsap';
import {useCues} from '../../lib/cue';
import {Icon} from '../kit/icons';
import {pop, show} from '../kit/motion';

export type ChatMessage = {
  from: 'user' | 'ai';
  text: string;
  at: string;
};

export type ChatAppProps = {
  messages: ChatMessage[];
  fileAt?: string;
  title?: string;
  fileName?: string;
};

export const ChatApp: FC<ChatAppProps> = ({
  messages,
  fileAt,
  title = 'Chat AI',
  fileName = 'baocao.pdf',
}) => {
  const {width} = useVideoConfig();
  const isWide = width > 1200;

  const [tFile, ...msgTimes] = useCues([fileAt, ...messages.map((msg) => msg.at)]);

  const ref = useGsapTimeline<HTMLDivElement>(
    ({timeline, selector}) => {
      if (tFile !== undefined) {
        pop(timeline, selector('.sf-chat-file'), tFile, 0.4, 0.75);
      }
      msgTimes.forEach((time, index) => {
        if (time !== undefined) {
          show(timeline, selector(`[data-chat-msg="${index}"]`), time, 0.4, 24);
        }
      });
    },
    {dependencies: [tFile, ...msgTimes]},
  );

  const cardStyle: CSSProperties = {
    position: 'absolute',
    left: isWide ? 360 : 130,
    top: isWide ? 110 : 450,
    width: isWide ? 1200 : 640,
    borderRadius: 36,
    background: 'var(--surface)',
    border: '2px solid var(--line)',
    boxShadow: '0 20px 44px color-mix(in srgb, var(--ink) 12%, transparent)',
    overflow: 'hidden',
    boxSizing: 'border-box',
  };

  return (
    <div ref={ref} style={{position: 'absolute', inset: 0}}>
      <div className="sf-chatapp" style={cardStyle}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 16,
            padding: isWide ? '22px 36px' : '20px 28px',
            borderBottom: '2px solid var(--line)',
            background: 'color-mix(in srgb, var(--paper) 65%, var(--surface))',
          }}
        >
          <span style={{width: 16, height: 16, borderRadius: '50%', background: 'var(--line)'}} />
          <span style={{width: 16, height: 16, borderRadius: '50%', background: 'var(--line)'}} />
          <span style={{width: 16, height: 16, borderRadius: '50%', background: 'var(--accent)'}} />
          <span
            style={{
              marginLeft: 12,
              fontSize: 42,
              fontWeight: 700,
              lineHeight: 1.3,
              color: 'var(--ink)',
            }}
          >
            {title}
          </span>
        </div>

        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 22,
            padding: isWide ? '32px 36px' : '28px 28px',
          }}
        >
          {fileAt ? (
            <div
              className="sf-chat-file"
              style={{
                alignSelf: 'flex-end',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 14,
                padding: '12px 24px',
                borderRadius: 24,
                background: 'var(--paper)',
                border: '2px solid var(--line)',
                fontSize: 40,
                fontWeight: 600,
                lineHeight: 1.3,
                color: 'var(--ink)',
              }}
            >
              <Icon name="file" style={{width: 34, height: 34, stroke: 'var(--accent)'}} />
              <span>{fileName}</span>
            </div>
          ) : null}

          {messages.map((msg, index) => {
            const isUser = msg.from === 'user';
            return (
              <div
                key={`${msg.at}-${index}`}
                data-chat-msg={index}
                style={{
                  alignSelf: isUser ? 'flex-end' : 'flex-start',
                  maxWidth: '88%',
                  padding: '18px 28px',
                  borderRadius: 28,
                  background: isUser ? 'var(--ink)' : 'var(--paper)',
                  color: isUser ? 'var(--on-ink)' : 'var(--ink)',
                  border: isUser ? 'none' : '2px solid var(--line)',
                  fontSize: 42,
                  fontWeight: 600,
                  lineHeight: 1.3,
                  boxSizing: 'border-box',
                }}
              >
                {msg.text}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
