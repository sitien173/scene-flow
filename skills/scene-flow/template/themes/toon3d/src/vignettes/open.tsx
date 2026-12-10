// Sentence 1: the opening crane onto the kitchen, then "không làm ra lạnh" (cross) and "đẩy hơi nóng đi".
// KitchenWorld is the shared kitchen: the kitchen set, the fridge in its slot and four foods on its shelves. The state of
// the world comes from the vignette on screen, so the shared props depend only on the time it is given.
import type {FC} from 'react';
import {crane, type Pose} from '../theme/kit/camera';
import {useVignetteClock} from '../theme/kit/frame';
import {StageGround} from '../theme/kit/setting';
import {BigText, Mark} from '../theme/kit/overlay';
import {Foods} from './models/food';
import {Fridge, fridgeAnchor} from './models/fridge';
import {Kitchen, KITCHEN_SLOT} from './models/kitchen';

export const WORLD = 'kitchen';

export type KitchenState = {t: number; open?: number; light?: number; heat?: number; frost?: number; warm?: number; shown?: boolean; popFrom?: number | null};

export const KitchenWorld: FC<{state: KitchenState}> = ({state}) => (
  <>
    <StageGround yard={11} />
    <Kitchen />
    <Fridge state={state} position={KITCHEN_SLOT} />
    <Foods state={state} position={KITCHEN_SLOT} />
  </>
);

const POSE: Pose = {pos: [0.8, 2.6, 10.5], look: [-1, 1.9, -1.6], fov: 40};

export const pose = (t: number): Pose => crane(t, {...POSE, pos: POSE.pos, height: -0.5, dur: 3});
export const state = (t: number): KitchenState => ({t, shown: false});

/** Objects only this vignette shows: none. */
export const Vignette: FC<{id: string}> = () => null;

export const Overlay: FC = () => {
  const clock = useVignetteClock();
  return (
    <>
      <Mark kind="x" anchor={fridgeAnchor('door', KITCHEN_SLOT)} at={clock.beat('not')} hold={1.1} />
      <BigText text="ĐẨY NÓNG ĐI" at={clock.beat('push')} hold={1.6} y={560} />
    </>
  );
};
