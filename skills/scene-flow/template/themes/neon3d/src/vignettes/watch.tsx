// Sentence 9: reading what the AI is thinking may be one of the few monitoring tools left.
import type {FC} from 'react';
import {useCamera, useVignetteClock} from '../theme/kit/frame';
import {PALETTE, useStage} from '../theme/kit/look';
import {ease, orbit, progress} from '../theme/kit/motion';
import {HoloPanel} from './models/holo-panel';
import {RewardCore} from './models/reward-core';
import {ThoughtGraph} from './models/thought-graph';

export const LABEL = {text: 'GIÁM SÁT', start: 'tool', glow: PALETTE.accent};

export const Vignette: FC<{id: string}> = () => {
  const clock = useVignetteClock();
  const t = clock.t;
  const stage = useStage({fog: '#0F0A2C', top: '#24145E'});
  const camera = useCamera(40);
  const readAt = clock.beat('read');

  orbit(camera, t, {center: [0, 1.6, 0], radius: 10.5, height: 1.1, angle: -0.3, speed: 0.07, look: [0, 0.4, 0]});

  return (
    <>
      <primitive object={stage} />
      <RewardCore color={PALETTE.accent} beamColor={PALETTE.primary} size={0.55} />
      <ThoughtGraph
        color={PALETTE.good}
        accent={PALETTE.highlight}
        nodes={14}
        size={0.95}
        seed={23}
        position={[0, 2.35, 0]}
        lit={0.3 + 0.7 * ease(progress(t, readAt, 0.8))}
      />
      {[-1, 1].map((side, k) => (
        <HoloPanel
          key={side}
          width={1.3}
          height={0.9}
          title={k ? 'Monitor' : 'CoT'}
          lines={3}
          color={k ? PALETTE.highlight : PALETTE.accent}
          seed={50 + k}
          shift={k}
          position={[side * 1.35, 1.7, 0.2]}
          rotation={[0, -side * 0.45, 0]}
          popAt={readAt + 0.2 * k}
        />
      ))}
    </>
  );
};
