// Sentence 5: a hard cut to the compressor cutaway. The piston squeezes the gas; the outlet line and a thermometer turn
// hot on "nóng hơn".
import type {FC} from 'react';
import * as THREE from 'three';
import type {Pose} from '../theme/kit/camera';
import {beatAt, H, useVignetteClock} from '../theme/kit/frame';
import {Beads} from '../theme/kit/fx';
import {ink, toon, useModel} from '../theme/kit/look';
import {ease, pop, progress} from '../theme/kit/motion';
import {BigText} from '../theme/kit/overlay';
import {StageGround} from '../theme/kit/setting';
import {Compressor, type CompressorState, compressorPath} from './models/compressor';

export const WORLD = 'compressor';

const ID = 'squeeze';
const POSE: Pose = {pos: [0.2, 2.2, 8.2], look: [0.2, 1.7, 0], fov: 40};
const GAS_IN = compressorPath('in');
const GAS_OUT = compressorPath('out');

export const CompressorWorld: FC<{state: CompressorState}> = ({state}) => (
  <>
    <StageGround yard={9} />
    <Compressor state={state} options={{cutaway: true}} />
  </>
);

const heatAt = (t: number): number => {
  const squeeze = beatAt(ID, 'squeeze');
  return ease(progress(t, squeeze, beatAt(ID, 'hot') - squeeze + 0.4), 'inOut');
};

export const pose = (): Pose => POSE;
export const state = (t: number): CompressorState => ({t, rate: 1.5, heat: heatAt(t)});

// a thermometer beside the shell: glass tube, bulb and a red column that rises with the heat
function makeMeter() {
  const group = new THREE.Group();
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 1.2, 12), toon('#FFFFFF'));
  glass.position.y = 0.75;
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.17, 14, 10), toon('#DD3428'));
  bulb.position.y = 0.12;
  const column = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1, 10), toon('#DD3428'));
  column.geometry.translate(0, 0.5, 0);
  column.position.set(0, 0.2, 0.05);
  group.add(glass, bulb, column);
  ink(group);
  group.position.set(-0.7, 0.25, 1.9);
  return {group, column};
}

export const Vignette: FC<{id: string}> = () => {
  const clock = useVignetteClock();
  const meter = useModel(makeMeter, []);
  const s = pop(clock.t, clock.beat('squeeze') - 0.2);
  meter.group.visible = s > 0;
  meter.group.scale.setScalar(Math.max(s, 1e-4));
  meter.column.scale.y = 0.15 + 0.95 * heatAt(clock.t);
  return (
    <>
      <Beads points={GAS_IN} options={{distance: 8.2, color: '#F6B58A', start: 0, onTop: true}} t={clock.t} />
      <Beads points={GAS_OUT} options={{distance: 8.2, color: '#F08A4B', glow: '#FFD2B0', start: clock.beat('squeeze'), onTop: true}} t={clock.t} />
      <primitive object={meter.group} />
    </>
  );
};

export const Overlay: FC = () => {
  const clock = useVignetteClock();
  return <BigText text="NÓNG HƠN BẾP" at={clock.beat('hot')} hold={1.4} y={H - 200} size={96} />;
};
