// Sentence 6: through the compressor world back to the bench, behind the fridge. The condenser glows hot and beads run down
// its coil as the gas gives its heat to the room and turns back to liquid.
import type {FC} from 'react';
import {type Pose, push} from '../theme/kit/camera';
import {beatAt, useVignetteClock} from '../theme/kit/frame';
import {Beads} from '../theme/kit/fx';
import {ease, frames, progress} from '../theme/kit/motion';
import {Card, Label} from '../theme/kit/overlay';
import {fridgePath} from './models/fridge';
import type {BenchState} from './pipe';

export const WORLD = 'bench';

const ID = 'condense';
const POSE: Pose = {pos: [0.4, 3.1, -9.4], look: [0, 2.9, -0.8], fov: 40};
const COIL = fridgePath('condenser');

export const pose = (t: number): Pose => push(t, {...POSE, pos: POSE.pos, amount: 1.2, dur: 4});
export const state = (t: number): BenchState => ({t, heat: 1 - 0.6 * ease(progress(t, beatAt(ID, 'liquid'), 1), 'inOut'), frost: 0.6});

export const Vignette: FC<{id: string}> = () => {
  const clock = useVignetteClock();
  return <Beads points={COIL} options={{distance: 8.6, color: '#F08A4B', glow: '#FFD2B0', start: 0, onTop: true}} t={clock.t} />;
};

export const Overlay: FC = () => {
  const clock = useVignetteClock();
  const give = clock.beat('give');
  const liquid = clock.beat('liquid');
  return (
    <>
      <Card title="Dàn nóng" body="Tỏa nhiệt ra phòng" at={give} hold={liquid - give - frames(18) - 0.1} y={440} width={600} />
      <Label text="Ga hóa lỏng" at={liquid} hold={1.4} y={520} />
    </>
  );
};
