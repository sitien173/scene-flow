// Sentence 4: the reward crystal, and the agent soaking up points it did not earn.
import type {FC} from 'react';
import {useCamera, useVignetteClock} from '../theme/kit/frame';
import {PALETTE, useModel, useStage} from '../theme/kit/look';
import {dolly, pixels} from '../theme/kit/motion';
import {AgentBot} from './models/agent-bot';
import {RewardCore} from './models/reward-core';

export const LABEL = {text: 'REWARD HACKING', start: 'name', glow: PALETTE.highlight};

export const Vignette: FC<{id: string}> = () => {
  const clock = useVignetteClock();
  const t = clock.t;
  const stage = useStage({fog: '#1A0B2E', top: '#3A1050'});
  const camera = useCamera(40);
  const points = useModel(() => {
    const made = pixels({color: PALETTE.highlight, count: 40, origin: [0, 1.9, 0], spread: 1.1, height: 3.2, size: 0.09, speed: 0.3, seed: 12});
    return {group: made.object, update: made.update};
  }, []);
  const cheatAt = clock.beat('cheat');

  dolly(camera, t, {from: [-1.2, 2.5, 9.2], to: [-0.4, 2.3, 10.6], look: [0.2, 0.5, 0], dur: 5.6, curve: 'out'});
  points.update(t);

  return (
    <>
      <primitive object={stage} />
      <RewardCore color={PALETTE.highlight} beamColor={PALETTE.secondary} size={0.8} power={t > cheatAt ? 1.6 : 1} />
      <primitive object={points.group} />
      <AgentBot
        color={PALETTE.secondary}
        eyeColor={PALETTE.highlight}
        size={0.85}
        seed={9}
        position={[1.0, 0, 1.0]}
        popAt={0.4}
        look={[-0.8, 0.5]}
        squint={t > cheatAt ? 0.6 : 0}
        cheer={t > cheatAt ? 1 : 0}
      />
    </>
  );
};
