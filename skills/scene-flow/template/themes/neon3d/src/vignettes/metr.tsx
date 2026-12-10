// Sentence 2: an evaluator hands the agent coding tasks that are scored automatically.
import type {FC} from 'react';
import {useCamera, useVignetteClock} from '../theme/kit/frame';
import {PALETTE, useStage} from '../theme/kit/look';
import {ease, orbit, progress} from '../theme/kit/motion';
import {AgentBot} from './models/agent-bot';
import {HoloPanel} from './models/holo-panel';

export const LABEL = {text: 'METR · 2025', start: 0.2, glow: PALETTE.accent};

export const Vignette: FC<{id: string}> = () => {
  const clock = useVignetteClock();
  const t = clock.t;
  const stage = useStage({fog: '#130B33'});
  const camera = useCamera(38);
  const taskAt = clock.beat('task');
  const scoreAt = clock.beat('score');

  orbit(camera, t, {center: [0, 1.15, 0], radius: 9, height: 1.9, angle: -0.35, speed: 0.06, look: [0, -0.1, 0]});

  return (
    <>
      <primitive object={stage} />
      <HoloPanel
        width={1.5}
        height={0.95}
        title="Task 01"
        lines={4}
        color={PALETTE.accent}
        seed={21}
        position={[-0.3, 1.85, -1.0]}
        popAt={taskAt - 0.1}
      />
      <HoloPanel
        width={1.3}
        height={0.95}
        title="Score"
        color={PALETTE.good}
        stamp="PASS"
        seed={22}
        position={[1.2, 1.6, 0.3]}
        rotation={[0, -0.3, 0]}
        popAt={scoreAt}
      />
      <AgentBot
        color={PALETTE.accent}
        eyeColor={PALETTE.good}
        size={0.85}
        seed={3}
        position={[-0.55, 0, 0.6]}
        popAt={0}
        look={t > scoreAt ? [0.9, 0.3] : [0.6, 0.8]}
        cheer={ease(progress(t, scoreAt + 0.2, 0.4))}
      />
    </>
  );
};
