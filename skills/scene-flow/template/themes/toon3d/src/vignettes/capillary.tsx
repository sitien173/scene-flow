// Sentence 7: a short flight round to the capillary tube. The pressure drops, the beads turn cold and run on into the
// evaporator; a sweep marks "lạnh đi".
import type {FC} from 'react';
import {crane, type Pose} from '../theme/kit/camera';
import {beatAt, useVignetteClock} from '../theme/kit/frame';
import {Beads} from '../theme/kit/fx';
import {ease, progress} from '../theme/kit/motion';
import {Callout, Sweep} from '../theme/kit/overlay';
import {fridgeAnchor, fridgePath} from './models/fridge';
import type {BenchState} from './pipe';

export const WORLD = 'bench';

const ID = 'capillary';
const POSE: Pose = {pos: [-5.6, 1.4, -6], look: [-0.5, 1.6, -0.7], fov: 40};
const TUBE = fridgePath('capillary');
const COIL = fridgePath('evaporator');

export const pose = (t: number): Pose => crane(t, {...POSE, pos: POSE.pos, height: 0.9, dur: 3.5});
export const state = (t: number): BenchState => ({t, heat: 0.4, frost: 0.6 + 0.4 * ease(progress(t, beatAt(ID, 'cold'), 0.8), 'out')});

export const Vignette: FC<{id: string}> = () => {
  const clock = useVignetteClock();
  const cold = clock.beat('cold');
  return (
    <>
      <Beads points={TUBE} options={{distance: 7.4, color: '#FFFFFF', start: 0, end: cold + 0.4, onTop: true}} t={clock.t} />
      <Beads points={COIL} options={{distance: 7.4, color: '#7FC4E8', glow: '#E6F6FF', start: cold, onTop: true}} t={clock.t} />
    </>
  );
};

export const Overlay: FC = () => {
  const clock = useVignetteClock();
  return (
    <>
      <Callout text="Giảm áp" anchor={fridgeAnchor('capillary')} at={clock.beat('drop')} hold={1.5} />
      <Sweep at={clock.beat('cold')} />
    </>
  );
};
