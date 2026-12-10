// Sentence 9: on the bench at night. The camera holds behind the fridge while its back glows warm, then swings round to the
// front as the door opens: the back is warm, the food stays cool (check mark).
import type {FC} from 'react';
import type {Pose} from '../theme/kit/camera';
import {beatAt, useVignetteClock} from '../theme/kit/frame';
import {ease, lerp, progress} from '../theme/kit/motion';
import {Label, Mark} from '../theme/kit/overlay';
import {foodTop, Foods} from './models/food';
import type {BenchState} from './pipe';

export const WORLD = 'bench';

const ID = 'end';
const IN = 0.9; // the in move's dur in vignettes.json; the back label waits until the camera has landed

// the orbit around the fridge: angle 0 faces the door (+z), PI faces the back
const swing = (a: number, r: number, y: number, look: [number, number, number]): Pose => ({pos: [r * Math.sin(a), y, -0.4 + r * Math.cos(a)], look, fov: 40});

// the swing to the front, 30 frames, lands just before "mát"
const turnAt = (): number => beatAt(ID, 'cool') - 1.2;
const swingX = (t: number): number => ease(progress(t, turnAt(), 1), 'inOut');

export const pose = (t: number): Pose => {
  const x = swingX(t);
  return swing(lerp(Math.PI - 0.55, 0.08, x), lerp(7.5, 6.6, x), lerp(2.7, 2.4, x), [0, lerp(1.9, 1.7, x), lerp(-0.6, 0, x)]);
};

export const state = (t: number): BenchState => ({
  t,
  open: ease(progress(t, beatAt(ID, 'cool') - 0.3, 0.6), 'inOut'),
  heat: 1 - 0.4 * swingX(t),
  frost: 0.8,
});

export const Vignette: FC<{id: string}> = () => {
  const clock = useVignetteClock();
  return <Foods state={{t: clock.t, warm: 0}} wisps={false} />;
};

export const Overlay: FC = () => {
  const clock = useVignetteClock();
  const back = clock.beat('back');
  const cool = clock.beat('cool');
  const turn = cool - 1.2;
  const shown = Math.max(back, IN);
  return (
    <>
      <Label text="Lưng tủ ấm" at={shown} hold={turn - shown} y={430} color="#DD3428" />
      <Label text="Đồ ăn vẫn mát" at={cool} hold={2} y={430} color="#2D884E" />
      <Mark kind="check" anchor={foodTop(0, [0, 0, 0])} at={cool + 0.3} hold={1.5} />
    </>
  );
};
