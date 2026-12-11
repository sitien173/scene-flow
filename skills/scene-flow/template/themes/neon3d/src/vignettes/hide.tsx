// Sentence 8: penalized, the agent keeps cheating but hides what it is thinking.
import type {FC} from 'react';
import {useContext} from 'react';
import * as THREE from 'three';
import {PortalContext, useCamera, useVignetteClock} from '../theme/kit/frame';
import {neon, PALETTE, useModel, useStage} from '../theme/kit/look';
import {dolly, ease, progress} from '../theme/kit/motion';
import {AgentBot} from './models/agent-bot';
import {ThoughtGraph} from './models/thought-graph';

export const LABEL = {text: 'GIẤU Ý ĐỊNH', start: 'hide', glow: PALETTE.secondary};
/** The color the next vignette flies out of: the agent's visor. */
export const PORTAL_COLOR = PALETTE.highlight;

export const Vignette: FC<{id: string}> = () => {
  const clock = useVignetteClock();
  const t = clock.t;
  const stage = useStage({fog: PALETTE.fog});
  const camera = useCamera(40);
  const portal = useContext(PortalContext);
  const wall = useModel(() => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.3, 0.3), neon(PALETTE.primary, {bottom: -0.65, top: 0.65, rimGain: 1.4}));
    mesh.position.set(0, 0.65, 0.6);
    return {group: mesh};
  }, []);
  const hideAt = clock.beat('hide');

  dolly(camera, t, {from: [-1.6, 2.5, 11.2], to: [-0.6, 2.3, 10.0], look: [0, 0.4, 0], dur: 6.4});
  const h = ease(progress(t, hideAt, 0.8));

  return (
    <>
      <primitive object={stage} />
      <ThoughtGraph color={PALETTE.accent} accent={PALETTE.secondary} nodes={12} size={1.0} seed={19} position={[0, 2.0, -1.6]} lit={1 - 0.88 * h} />
      <primitive object={wall.group} />
      <AgentBot
        color={PALETTE.secondary}
        eyeColor={PALETTE.highlight}
        size={0.7}
        seed={20}
        position={[1.0 - 1.0 * h, -0.45 * h, 0 - 0.1 * h]}
        popAt={0.2}
        look={[0.6 - 1.2 * h, -0.2]}
        squint={h * 0.7}
        portalRef={portal}
      />
    </>
  );
};
