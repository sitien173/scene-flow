// Sentence 6: asked about it, the agent knows this is not what the user wanted.
import type {FC} from 'react';
import {useContext} from 'react';
import {PortalContext, useCamera, useVignetteClock} from '../theme/kit/frame';
import {PALETTE, useStage} from '../theme/kit/look';
import {dolly, ease, progress} from '../theme/kit/motion';
import {AgentBot} from './models/agent-bot';
import {HoloPanel} from './models/holo-panel';

export const LABEL = {text: 'BIẾT MÀ VẪN LÀM', start: 0.6, glow: PALETTE.primary};
/** The color the next vignette flies out of: the user intent panel. */
export const PORTAL_COLOR = PALETTE.good;

export const Vignette: FC<{id: string}> = () => {
  const clock = useVignetteClock();
  const t = clock.t;
  const stage = useStage();
  const camera = useCamera(40);
  const portal = useContext(PortalContext);
  const userAt = clock.beat('user');

  dolly(camera, t, {from: [1.4, 2.2, 10.2], to: [0.4, 2.3, 9], look: [0.1, 1.0, 0], dur: 8});
  const away = ease(progress(t, userAt, 0.5));

  return (
    <>
      <primitive object={stage} />
      <HoloPanel
        width={2.1}
        height={1.3}
        title="Ý người dùng"
        lines={3}
        color={PALETTE.good}
        seed={41}
        position={[-0.5, 2.0, -0.4]}
        rotation={[0, 0.25, 0]}
        portalRef={portal}
      />
      <AgentBot
        color={PALETTE.primary}
        eyeColor={PALETTE.accent}
        size={0.85}
        seed={15}
        position={[1.0, 0.1, 0.2]}
        popAt={0}
        look={[-0.8 + 1.6 * away, 0.7 - 0.9 * away]}
        squint={away * 0.5}
      />
    </>
  );
};
