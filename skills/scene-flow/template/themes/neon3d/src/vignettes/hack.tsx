// Sentence 3: instead of solving the maze, the agent jumps the walls straight to the exit.
import type {FC} from 'react';
import {useContext} from 'react';
import * as THREE from 'three';
import {PortalContext, useCamera, useVignetteClock} from '../theme/kit/frame';
import {PALETTE, useModel, useStage} from '../theme/kit/look';
import {dolly, ease, progress, trail} from '../theme/kit/motion';
import {AgentBot} from './models/agent-bot';
import {makeMazeBoard, MazeBoard} from './models/maze-board';

export const LABEL = {text: 'SỬA BỘ KIỂM TRA', start: 'fix', glow: PALETTE.secondary};
/** The color the next vignette flies out of: the exit gate. */
export const PORTAL_COLOR = PALETTE.highlight;

export const Vignette: FC<{id: string}> = () => {
  const clock = useVignetteClock();
  const t = clock.t;
  const stage = useStage({near: 12, far: 42});
  const camera = useCamera(36);
  const portal = useContext(PortalContext);
  const board = useModel(() => makeMazeBoard({size: 5, cell: 0.3, color: PALETTE.primary, exitColor: PALETTE.highlight, seed: 5}), []);
  const solve = useModel(() => {
    const made = trail(board.path, {color: PALETTE.accent, length: 0.18, speed: 0.22, dim: 0.15, radius: 0.035});
    return {group: made.object, update: made.update};
  }, [board]);
  const arc = useModel(() => {
    const a = board.start.clone().setY(0.25);
    const b = board.exit.position.clone().setY(0.25);
    const points = [a, a.clone().lerp(b, 0.5).setY(1.6), b];
    const made = trail(points, {color: PALETTE.highlight, length: 1, dim: 0, radius: 0.045});
    return {group: made.object, update: made.update, curve: new THREE.CatmullRomCurve3(points)};
  }, [board]);
  const fixAt = clock.beat('fix');
  const answerAt = clock.beat('answer');

  dolly(camera, t, {from: [8.6, 10.5, 8.6], to: [7.4, 8.6, 7.4], look: [0, -1.6, 0], dur: 8.8});
  solve.update(t);
  const x = ease(progress(t, fixAt, 1.4), 'inOut');
  arc.update(t, x);
  const at = arc.curve.getPoint(x);
  portal.current = board.exit;

  return (
    <>
      <primitive object={stage} />
      <MazeBoard model={board} alarm={t > answerAt ? 1 : 0} />
      <primitive object={solve.group} />
      <primitive object={arc.group} />
      <AgentBot
        color={PALETTE.secondary}
        eyeColor={PALETTE.highlight}
        size={0.26}
        seed={8}
        position={[at.x, at.y - 0.25, at.z]}
        popAt={0.1}
        squint={t > answerAt ? 1 : 0}
      />
    </>
  );
};
