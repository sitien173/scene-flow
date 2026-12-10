// Sentence 4: the fridge alone on the paper stage (the bench world). The camera orbits behind it while beads carry the warm
// gas down the suction line to the compressor. BenchWorld is shared by the back-of-fridge vignettes.
import type {FC} from 'react';
import {orbit, type Pose} from '../theme/kit/camera';
import {useVignetteClock} from '../theme/kit/frame';
import {Beads} from '../theme/kit/fx';
import {Callout} from '../theme/kit/overlay';
import {StageGround} from '../theme/kit/setting';
import {Fridge, fridgeAnchor, fridgePath} from './models/fridge';

export const WORLD = 'bench';

export type BenchState = {t: number; open?: number; heat?: number; frost?: number};

export const BenchWorld: FC<{state: BenchState}> = ({state}) => (
  <>
    <StageGround yard={7} />
    <Fridge state={state} />
  </>
);

const SUCTION = fridgePath('suction');

export const pose = (t: number): Pose => orbit(t, {center: [0, 1.3, -0.7], radius: 7.6, height: 1.2, angle: 2.2, speed: 0.12, fov: 40});
export const state = (t: number): BenchState => ({t, heat: 0, frost: 0.6});

export const Vignette: FC<{id: string}> = () => {
  const clock = useVignetteClock();
  return <Beads points={SUCTION} options={{distance: 7.6, color: '#F6B58A', glow: '#FFE6CC', start: clock.beat('run') - 0.3, onTop: true}} t={clock.t} />;
};

export const Overlay: FC = () => {
  const clock = useVignetteClock();
  return <Callout text="Máy nén" anchor={fridgeAnchor('compressor')} at={clock.beat('comp')} hold={1.5} />;
};
