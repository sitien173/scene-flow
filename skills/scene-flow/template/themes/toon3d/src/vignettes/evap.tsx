// Sentence 3: into the open fridge to the evaporator at the back wall; cold beads run its coil, frost grows and the food
// wisps fade as the gas soaks up their heat.
import type {FC} from 'react';
import type {Pose} from '../theme/kit/camera';
import {beatAt, H, useVignetteClock} from '../theme/kit/frame';
import {Beads} from '../theme/kit/fx';
import {ease, progress} from '../theme/kit/motion';
import {Card} from '../theme/kit/overlay';
import {fridgePath} from './models/fridge';
import {KITCHEN_SLOT} from './models/kitchen';
import type {KitchenState} from './open';

export const WORLD = 'kitchen';

const ID = 'evap';
const POSE: Pose = {pos: [-1.6, 2.5, 2.4], look: [-1.6, 2.6, -2.2], fov: 40};
const COIL = fridgePath('evaporator', KITCHEN_SLOT);

export const pose = (): Pose => POSE;

export const state = (t: number): KitchenState => ({
  t,
  open: 1,
  frost: ease(progress(t, beatAt(ID, 'boil'), 1.2), 'out'),
  warm: 1 - ease(progress(t, beatAt(ID, 'soak'), 1), 'inOut'),
});

export const Vignette: FC<{id: string}> = () => {
  const clock = useVignetteClock();
  return <Beads points={COIL} options={{distance: 4.6, color: '#7FC4E8', glow: '#E6F6FF', start: clock.beat('coil'), onTop: true}} t={clock.t} />;
};

export const Overlay: FC = () => {
  const clock = useVignetteClock();
  return <Card title="Dàn lạnh" body="Ga bay hơi, hút nhiệt" at={clock.beat('coil')} hold={2.6} y={H - 540} width={600} />;
};
