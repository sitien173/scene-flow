// Sentence 7: the chain of thought as a graph. A penalty pulse hits the cheating thoughts.
import type {FC} from 'react';
import * as THREE from 'three';
import {useCamera, useVignetteClock} from '../theme/kit/frame';
import {glow, PALETTE, useModel, useStage} from '../theme/kit/look';
import {ease, orbit, progress} from '../theme/kit/motion';
import {AgentBot} from './models/agent-bot';
import {ThoughtGraph} from './models/thought-graph';

export const LABEL = {text: 'CHUỖI LẬP LUẬN', start: 0.5, glow: PALETTE.accent};

export const Vignette: FC<{id: string}> = () => {
  const clock = useVignetteClock();
  const t = clock.t;
  const stage = useStage({fog: '#0E0A30', top: '#16205A'});
  const camera = useCamera(40);
  const pulse = useModel(() => {
    const mesh = new THREE.Mesh(new THREE.TorusGeometry(1, 0.03, 8, 96), glow(PALETTE.bad, 2.6, {opacity: 1}));
    mesh.position.set(0, 1.9, 0);
    return {group: mesh};
  }, []);
  const punishAt = clock.beat('punish');

  orbit(camera, t, {center: [0, 1.5, 0], radius: 10, height: 1.2, angle: 0.4, speed: -0.12, look: [0, 0.55, 0]});
  const p = progress(t, punishAt, 1.1);
  pulse.group.visible = p > 0 && p < 1;
  pulse.group.scale.setScalar(0.2 + 2.2 * ease(p, 'out'));
  (pulse.group.material as THREE.MeshBasicMaterial).opacity = 1 - p;
  pulse.group.lookAt(camera.position);

  return (
    <>
      <primitive object={stage} />
      <ThoughtGraph color={PALETTE.accent} accent={PALETTE.secondary} nodes={16} size={0.95} seed={17} position={[0, 1.9, 0]} />
      <primitive object={pulse.group} />
      <AgentBot
        color={PALETTE.good}
        eyeColor={PALETTE.accent}
        size={0.55}
        seed={18}
        position={[0, 0, 0.8]}
        popAt={0.3}
        look={[0, 0.9]}
        squint={p > 0 && p < 1 ? 1 - p : 0}
      />
    </>
  );
};
