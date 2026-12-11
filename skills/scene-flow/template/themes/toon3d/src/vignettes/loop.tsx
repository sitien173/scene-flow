// Sentence 8: the light turns to night (vignettes.json) while the camera circles the fridge and the whole loop runs; a
// counter ticks the cycles as they repeat.
import type {FC} from 'react';
import {orbit, type Pose} from '../theme/kit/camera';
import {beatAt, useVignetteClock} from '../theme/kit/frame';
import {Beads, counter} from '../theme/kit/fx';
import {flight, progress} from '../theme/kit/motion';
import {Label} from '../theme/kit/overlay';
import {fridgePath} from './models/fridge';
import type {BenchState} from './pipe';

export const WORLD = 'bench';

const ID = 'loop';
const LOOP = fridgePath('loop');

export const pose = (t: number): Pose => orbit(t, {center: [0, 2.2, -0.4], radius: 9.5, height: 0.6, angle: 0.5, speed: 0.22, fov: 40});

export const state = (t: number): BenchState => {
  // the fridge warms a little before each cycle: the condenser pulses with the counter
  const again = beatAt(ID, 'again');
  const pulse = flight(progress(t, again, beatAt(ID, 'warm') - again + 0.6), 0.5);
  return {t, heat: 0.3 + 0.5 * pulse, frost: 0.8};
};

export const Vignette: FC<{id: string}> = () => {
  const clock = useVignetteClock();
  return <Beads points={LOOP} options={{distance: 9.5, color: '#FFF6C8', closed: true, start: 0}} t={clock.t} />;
};

export const Overlay: FC = () => {
  const clock = useVignetteClock();
  const again = clock.beat('again');
  const warm = clock.beat('warm');
  const cycles = counter({from: 1, to: 4, start: again, dur: warm - again + 0.6, steps: 3, prefix: 'Vòng '});
  return <Label text={cycles(clock.t)} at={again} hold={warm - again + 1.2} y={480} />;
};
