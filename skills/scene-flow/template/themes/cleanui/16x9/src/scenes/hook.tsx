import {AbsoluteFill} from 'remotion';
import {useGsapTimeline} from '@remotion/gsap';
import {useCue} from '../lib/cue';
import {ProductMark} from '../theme/kit/icons';
import {pop, show} from '../theme/kit/motion';

export function HookScene() {
  const tClaude = useCue('hook-claude');
  const tGpt = useCue('hook-gpt');
  const tRadial = useCue('hook-radial');

  const ref = useGsapTimeline<HTMLDivElement>(
    ({timeline, selector}) => {
      timeline.fromTo(
        selector('#hook-radial'),
        {opacity: 0, scale: 0.6, transformOrigin: '50% 50%'},
        {opacity: 1, scale: 1, duration: 0.2, ease: 'power2.out'},
        tRadial,
      );
      timeline.to(
        selector('#hook-radial'),
        {opacity: 0, duration: 0.3, ease: 'power1.in'},
        tRadial + 0.2,
      );
      pop(timeline, selector('#hook-claude'), tClaude, 0.5);
      pop(timeline, selector('#hook-gpt'), tGpt, 0.5);
      show(timeline, selector('#hook-claude-name'), tClaude, 0.4, 16);
      show(timeline, selector('#hook-gpt-name'), tGpt, 0.4, 16);
    },
    {dependencies: [tClaude, tGpt, tRadial]},
  );

  return (
    <AbsoluteFill ref={ref}>
      <div className="wrap" id="w-hook">
        <div className="radial" id="hook-radial" style={{opacity: 0}} />
        <div className="logo logo-claude" id="hook-claude" style={{left: 620, top: 320}}>
          <ProductMark brand="claude" />
        </div>
        <div className="logo logo-openai" id="hook-gpt" style={{left: 1116, top: 320}}>
          <ProductMark brand="openai" />
        </div>
        <div className="name" id="hook-claude-name" style={{left: 562, top: 530}}>
          Claude
        </div>
        <div className="name" id="hook-gpt-name" style={{left: 1058, top: 530}}>
          ChatGPT
        </div>
      </div>
    </AbsoluteFill>
  );
}
