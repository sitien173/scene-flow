// Sentence 2: fly to the fridge front; the door opens on "cất" and the foods pop in one after another, still warm.
import type {FC} from 'react';
import {type Pose, push} from '../theme/kit/camera';
import {beatAt, useVignetteClock} from '../theme/kit/frame';
import {ease, progress} from '../theme/kit/motion';
import {Callout} from '../theme/kit/overlay';
import {foodTop} from './models/food';
import {KITCHEN_SLOT} from './models/kitchen';
import type {KitchenState} from './open';

export const WORLD = 'kitchen';

const POSE: Pose = {pos: [-1, 2, 5.2], look: [-1.6, 1.55, -1.8], fov: 40};
const ID = 'food';

export const pose = (t: number): Pose => push(t, {...POSE, pos: POSE.pos, amount: 0.8, dur: 3.5});

export const state = (t: number): KitchenState => {
  const store = beatAt(ID, 'store');
  const warm = beatAt(ID, 'warm');
  return {t, open: ease(progress(t, store - 0.5, 0.6), 'inOut'), warm: ease(progress(t, warm - 0.3, 0.6), 'out'), popFrom: store};
};

export const Vignette: FC<{id: string}> = () => null;

export const Overlay: FC = () => {
  const clock = useVignetteClock();
  const store = clock.beat('store');
  return <Callout text="Còn ấm" anchor={foodTop(0, KITCHEN_SLOT, clock.t, store)} at={clock.beat('warm')} hold={0.5} />;
};
