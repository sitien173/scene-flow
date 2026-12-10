// Sentence 5: one test, run after run. Every server tower turns red.
import type {FC} from 'react';
import {useCamera, useVignetteClock} from '../theme/kit/frame';
import {PALETTE, useStage} from '../theme/kit/look';
import {dolly, progress} from '../theme/kit/motion';
import {AgentBot} from './models/agent-bot';
import {ServerTower} from './models/server-tower';

export const LABEL = {text: 'MỌI LẦN CHẠY', start: 'every', glow: PALETTE.bad};

export const Vignette: FC<{id: string}> = () => {
  const clock = useVignetteClock();
  const t = clock.t;
  const stage = useStage({fog: '#170A26'});
  const camera = useCamera(40);
  const everyAt = clock.beat('every');

  dolly(camera, t, {from: [0, 2.0, 11], to: [0, 2.4, 9.4], look: [0, 0.2, 0], dur: 6});
  const alert = progress(t, 0.6, everyAt - 0.4);

  return (
    <>
      <primitive object={stage} />
      {[-1.25, 0, 1.25].map((x, k) => (
        <ServerTower
          key={x}
          units={8}
          color={PALETTE.primary}
          ledColor={PALETTE.good}
          alertColor={PALETTE.bad}
          seed={30 + k}
          alert={alert}
          position={[x, 0, -0.8 - Math.abs(x) * 0.4]}
          rotation={[0, -x * 0.25, 0]}
        />
      ))}
      <AgentBot
        color={PALETTE.bad}
        eyeColor={PALETTE.highlight}
        size={0.6}
        seed={14}
        position={[0, 0, 1.3]}
        popAt={0.2}
        look={[0, -0.4]}
        squint={alert}
      />
    </>
  );
};
