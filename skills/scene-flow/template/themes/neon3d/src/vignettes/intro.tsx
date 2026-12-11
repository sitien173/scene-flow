// Sentence 1: a line on the ground, and the agent that hops over it to a reward crystal.
import type {FC} from 'react';
import * as THREE from 'three';
import {useCamera, useVignetteClock} from '../theme/kit/frame';
import {glow, PALETTE, useModel, useStage} from '../theme/kit/look';
import {dolly, ease, pop, progress, trail} from '../theme/kit/motion';
import {AgentBot} from './models/agent-bot';
import {RewardCore} from './models/reward-core';

export const LABEL = {text: 'ĐƯỜNG TẮT', start: 'shortcut', glow: PALETTE.highlight};

export const Vignette: FC<{id: string}> = () => {
  const clock = useVignetteClock();
  const t = clock.t;
  const stage = useStage();
  const camera = useCamera(40);
  const line = useModel(() => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.04, 9), glow(PALETTE.secondary, 3));
    mesh.position.set(0.15, 0.02, -3.6);
    return {group: mesh};
  }, []);
  const jump = useModel(() => {
    const made = trail(
      [
        [-0.9, 0.6, 0.4],
        [0.2, 2.2, 0.2],
        [1.5, 0.8, -0.2],
      ],
      {color: PALETTE.highlight, length: 1, dim: 0},
    );
    return {group: made.object, update: made.update};
  }, []);
  const lineAt = clock.beat('line');
  const cutAt = clock.beat('shortcut');

  dolly(camera, t, {from: [0.2, 3.2, 11.5], to: [0.2, 2.5, 9.4], look: [0.2, 0.6, 0], dur: 8.5});
  line.group.scale.z = Math.max(0.001, ease(progress(t, lineAt - 0.2, 0.9), 'out'));
  jump.update(t, progress(t, cutAt, 0.6));

  return (
    <>
      <primitive object={stage} />
      <AgentBot
        color={PALETTE.primary}
        eyeColor={PALETTE.accent}
        seed={1}
        position={[-0.5, 0, 0.4]}
        popAt={0.15}
        hop={cutAt}
        look={t > lineAt ? [0.9, -0.3] : undefined}
      />
      <primitive object={line.group} />
      <group position={[1.5, 0, -0.2]} scale={Math.max(0.0001, pop(t, 0.5))}>
        <RewardCore color={PALETTE.highlight} beamColor={PALETTE.secondary} size={0.35} />
      </group>
      <primitive object={jump.group} />
    </>
  );
};
