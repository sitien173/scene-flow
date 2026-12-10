// fridge: a toon fridge with a door that opens, shelves, an inner light, the evaporator coil inside at the back, the
// condenser coil and compressor outside at the back, and one refrigerant loop that beads can follow.
// Origin at the floor under the cabinet centre; the door faces +z and hinges on the left (-x) edge.
import type {FC} from 'react';
import * as THREE from 'three';
import type {Vec3} from '../../theme/kit/camera';
import {flatShade, ink, PALETTE, toon, useModel} from '../../theme/kit/look';
import {clamp01} from '../../theme/kit/motion';

export type FridgeOptions = {
  width?: number;
  height?: number;
  depth?: number;
  color?: string;
  liner?: string;
  handle?: string;
  coldColor?: string;
  hotColor?: string;
  pipe?: string;
  open?: number;
};

/** The state a caller sets from time: open 0..1 door angle, light 0..1 inner light, heat 0..1, frost 0..1. */
export type FridgeState = {t?: number; open?: number; light?: number; heat?: number; frost?: number};

export const FRIDGE_SEGMENTS = ['discharge', 'condenser', 'capillary', 'evaporator', 'suction'] as const;
export type FridgePath = (typeof FRIDGE_SEGMENTS)[number] | 'loop';

// The geometry of the default fridge, in its own frame. Anchors and the refrigerant loop follow from it.
const W = 1.6;
const H = 3.4;
const D = 1.3;
const S = 0.08;
const FOOT = 0.12;
const ZF = D / 2;
const ZB = -D / 2;
const ZE = ZB + S + 0.1;
const ZC = ZB - 0.12;
const ZS = ZB - 0.26;
const ZK = ZB - 0.42;
const COMP: Vec3 = [0.3, 0.32, ZK];
const DOOR_H = H - FOOT - 0.02;

const serp = (x0: number, x1: number, ys: number[], z: number): Vec3[] =>
  ys.flatMap((y, i): Vec3[] => (i % 2 ? [[x1, y, z], [x0, y, z]] : [[x0, y, z], [x1, y, z]]));

const SEGMENTS: Record<(typeof FRIDGE_SEGMENTS)[number], Vec3[]> = {
  discharge: [[COMP[0], 0.62, ZK], [0.62, 0.9, ZC - 0.04], [0.66, 3.1, ZC]],
  condenser: serp(0.6, -0.6, [3.1, 2.85, 2.6, 2.35, 2.1, 1.85, 1.6, 1.35, 1.1], ZC),
  capillary: [[-0.66, 1.0, ZC], [-0.66, 0.5, ZC], [-0.66, 0.5, ZE], [-0.62, 2.25, ZE]],
  evaporator: serp(-0.55, 0.55, [2.4, 2.7, 3.0], ZE),
  suction: [[0.62, 3.0, ZE], [0.66, 3.15, ZS], [0.66, 0.8, ZS], [COMP[0] + 0.2, 0.55, ZK]],
};

/** Anchors in the fridge frame, for callouts and marks. */
export const FRIDGE_ANCHORS: Record<string, Vec3> = {
  door: [W / 2 - 0.2, FOOT + DOOR_H * 0.6, ZF + 0.2],
  inside: [0, 1.75, 0],
  shelf: [0, 1.8, 0.1],
  light: [0, H - S - 0.1, ZB + 0.35],
  evaporator: [0, 2.7, ZE],
  condenser: [0, 2.1, ZC - 0.05],
  compressor: [COMP[0], 0.6, ZK],
  capillary: [-0.66, 1.2, ZE],
  suction: [0.66, 1.9, ZS],
  back: [0, 1.7, ZB - 0.05],
};

const shift = (p: Vec3, at: Vec3): Vec3 => [p[0] + at[0], p[1] + at[1], p[2] + at[2]];

/** World points of one segment or the whole closed loop, for beads (pass closed: true for "loop"). `at` is the fridge position. */
export function fridgePath(name: FridgePath, at: Vec3 = [0, 0, 0]): Vec3[] {
  const list = name === 'loop' ? FRIDGE_SEGMENTS.flatMap((k) => SEGMENTS[k]) : SEGMENTS[name];
  if (!list) {
    throw new Error(`fridge: no path ${JSON.stringify(name)}; use loop, ${FRIDGE_SEGMENTS.join(', ')}`);
  }
  return list.map((p) => shift(p, at));
}

/** World point of an anchor of the fridge that stands at `at`. */
export function fridgeAnchor(name: string, at: Vec3 = [0, 0, 0]): Vec3 {
  const p = FRIDGE_ANCHORS[name];
  if (!p) {
    throw new Error(`fridge: no anchor ${JSON.stringify(name)}`);
  }
  return shift(p, at);
}

export function makeFridge({
  color = PALETTE.white,
  liner = '#EEF3F2',
  handle = PALETTE.stone,
  coldColor = '#7FC4E8',
  hotColor = '#F08A4B',
  pipe = '#5B5E70',
  open = 0,
}: FridgeOptions = {}) {
  const group = new THREE.Group();
  group.name = 'fridge';
  const flat = flatShade;
  const box = (w: number, h: number, d: number, material: THREE.Material, x: number, y: number, z: number, parent: THREE.Object3D = group): THREE.Mesh => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  };

  // cabinet: an open-front shell so the inside shows when the door opens
  const shell = toon(color);
  box(W, H - FOOT, S, shell, 0, FOOT + (H - FOOT) / 2, ZB + S / 2);
  box(S, H - FOOT, D, shell, -W / 2 + S / 2, FOOT + (H - FOOT) / 2, 0);
  box(S, H - FOOT, D, shell, W / 2 - S / 2, FOOT + (H - FOOT) / 2, 0);
  box(W, S, D, shell, 0, H - S / 2, 0);
  box(W, S, D, shell, 0, FOOT + S / 2, 0);
  box(W - 0.1, FOOT, D - 0.12, toon('#3F4152'), 0, FOOT / 2, 0);
  // liner glows a little while the door is open
  const linerMat = toon(liner, {emissive: '#000000'});
  box(W - 2 * S, H - FOOT - 2 * S, 0.02, linerMat, 0, FOOT + (H - FOOT) / 2, ZB + S + 0.01);
  const shelfMat = toon('#CFE6EA', {emissive: '#000000'});
  for (const y of [0.95, 1.75, 2.45]) {
    box(W - 2 * S - 0.02, 0.04, D - S - 0.4, shelfMat, 0, y, -0.1);
  }
  box(W - 2 * S - 0.04, 0.42, D - S - 0.3, toon('#D8ECEF'), 0, FOOT + S + 0.22, -0.04);
  const bulb = box(0.3, 0.08, 0.14, toon('#FFF6C8', {emissive: '#000000'}), 0, H - S - 0.05, ZB + 0.35);

  // door: pivot on the hinge edge
  const hinge = new THREE.Group();
  hinge.position.set(-W / 2, FOOT, ZF);
  group.add(hinge);
  box(W, DOOR_H, 0.12, toon(color), W / 2, DOOR_H / 2, 0.06, hinge);
  box(0.08, 1.1, 0.1, toon(handle), W - 0.16, DOOR_H * 0.6, 0.17, hinge);
  for (const y of [0.7, 1.5, 2.3]) {
    box(W - 0.3, 0.26, 0.2, toon('#D8ECEF'), W / 2, y, -0.12, hinge);
  }

  const tube = (points: Vec3[], material: THREE.Material, r = 0.035): THREE.Mesh => {
    const curve = new THREE.CatmullRomCurve3(
      points.map((p) => new THREE.Vector3(...p)),
      false,
      'catmullrom',
      0.2,
    );
    const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, points.length * 8, r, 6, false), material);
    group.add(mesh);
    return mesh;
  };
  const coldMat = toon(coldColor);
  const hotMat = toon(pipe);
  const pipeMat = toon(pipe);
  tube(SEGMENTS.discharge, hotMat);
  tube(SEGMENTS.condenser, hotMat, 0.045);
  tube(SEGMENTS.capillary, pipeMat, 0.022);
  tube(SEGMENTS.evaporator, coldMat, 0.05);
  tube(SEGMENTS.suction, pipeMat);
  // condenser wires and compressor
  for (const x of [-0.45, -0.15, 0.15, 0.45]) {
    box(0.025, 2.2, 0.025, toon(pipe), x, 2.1, ZC - 0.05);
  }
  const compressor = new THREE.Group();
  compressor.position.set(COMP[0], 0, ZK);
  group.add(compressor);
  const domeMat = toon('#3A3B4A');
  const can = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 0.34, 10), flat(domeMat));
  can.position.y = 0.3;
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2), flat(domeMat));
  cap.position.y = 0.47;
  compressor.add(can, cap);
  box(0.6, 0.06, 0.4, toon(PALETTE.stone), 0, 0.12, 0, compressor);
  ink(group);

  const cold = new THREE.Color(coldColor);
  const hot = new THREE.Color(hotColor);
  const grey = new THREE.Color(pipe);
  const mix = new THREE.Color();
  const white = new THREE.Color('#FFFFFF');
  const dark = new THREE.Color('#000000');
  const glow = new THREE.Color('#FFF6C8');
  const wash = new THREE.Color('#6A6A60');
  // state: open 0..1 door angle (0 shut, 1 about 110 degrees), light 0..1 inner light (defaults to the door),
  // heat 0..1 warms the condenser and discharge line, frost 0..1 whitens the evaporator. All set by the caller from t.
  function update(state: FridgeState = {}): void {
    const o = clamp01(state.open ?? open);
    hinge.rotation.y = -o * 1.92;
    const l = clamp01(state.light ?? (o > 0.02 ? 1 : 0));
    (bulb.material as THREE.MeshToonMaterial).emissive.copy(dark).lerp(glow, l);
    linerMat.emissive.copy(dark).lerp(wash, l);
    shelfMat.emissive.copy(dark).lerp(wash, l);
    hotMat.color.copy(mix.copy(grey).lerp(hot, clamp01(state.heat ?? 0)));
    coldMat.color.copy(mix.copy(cold).lerp(white, 0.7 * clamp01(state.frost ?? 0)));
  }
  update();
  return {group, update};
}

/** The fridge, posed from its state. */
export const Fridge: FC<{state: FridgeState; position?: Vec3}> = ({state, position}) => {
  const model = useModel(() => makeFridge(), []);
  model.update(state);
  return <primitive object={model.group} {...(position ? {position} : {})} />;
};
