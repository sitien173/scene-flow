// food: one toon food item. kind: "milk" (carton), "apple", "bowl" (soup), "cheese" (wedge). Optional heat wisps rise above
// it while it is still warm. Origin at the bottom centre of the item.
import type {FC} from 'react';
import * as THREE from 'three';
import type {Vec3} from '../../theme/kit/camera';
import {canvasTexture, flatShade, ink, PALETTE, toon, useModel} from '../../theme/kit/look';
import {popStart} from '../../theme/kit/fx';
import {clamp01, pop} from '../../theme/kit/motion';

export type FoodKind = 'milk' | 'apple' | 'bowl' | 'cheese';

/** Height of the top anchor of each kind, in the item's own units. */
export const FOOD_TOP: Record<FoodKind, number> = {milk: 0.9, apple: 0.55, bowl: 0.42, cheese: 0.32};

export type FoodOptions = {kind?: FoodKind; wisps?: boolean; warm?: number; wispColor?: string};

export function makeFood({kind = 'apple', wisps = true, warm = 0, wispColor = '#F08A4B'}: FoodOptions = {}) {
  const group = new THREE.Group();
  group.name = `food-${kind}`;
  const flat = flatShade;
  const mesh = (geometry: THREE.BufferGeometry, material: THREE.Material, x: number, y: number, z: number, parent: THREE.Object3D = group): THREE.Mesh => {
    const m = new THREE.Mesh(geometry, material);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  };
  const top = FOOD_TOP[kind];
  if (kind === 'milk') {
    const label = canvasTexture(64, 128, (g, w, h) => {
      g.fillStyle = '#FFFFFF';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#4868C8';
      g.fillRect(0, h * 0.45, w, h * 0.3);
    });
    mesh(new THREE.BoxGeometry(0.34, 0.62, 0.34), toon('#FFFFFF', {map: label}), 0, 0.31, 0);
    const gable = new THREE.Shape([new THREE.Vector2(-0.17, 0), new THREE.Vector2(0.17, 0), new THREE.Vector2(0, 0.2)]);
    const roof = new THREE.ExtrudeGeometry(gable, {depth: 0.34, bevelEnabled: false});
    roof.translate(0, 0, -0.17);
    roof.rotateY(Math.PI / 2);
    mesh(roof, flat(toon('#FFFFFF')), 0, 0.62, 0);
    mesh(new THREE.BoxGeometry(0.04, 0.1, 0.34), toon('#FFFFFF'), 0, 0.84, 0);
  } else if (kind === 'apple') {
    const body = mesh(new THREE.IcosahedronGeometry(0.24, 1), flat(toon('#D84A3A')), 0, 0.23, 0);
    body.scale.set(1, 0.9, 1);
    mesh(new THREE.CylinderGeometry(0.018, 0.02, 0.14, 5), flat(toon('#6A4A30')), 0, 0.48, 0);
    const leaf = mesh(new THREE.IcosahedronGeometry(0.07, 0), flat(toon(PALETTE.treeDark)), 0.07, 0.5, 0);
    leaf.scale.set(1.4, 0.4, 0.8);
  } else if (kind === 'bowl') {
    const shell = new THREE.SphereGeometry(0.34, 12, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2);
    const bowl = flat(toon('#F2EEE4'));
    bowl.side = THREE.DoubleSide;
    mesh(shell, bowl, 0, 0.34, 0);
    mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.02, 12), flat(toon('#E8A048')), 0, 0.3, 0);
    mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.05, 10), flat(toon('#F2EEE4')), 0, 0.02, 0);
  } else {
    mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.26, 3, 1, false, 0, Math.PI / 3), flat(toon(PALETTE.highlight)), 0, 0.13, 0);
    mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.02, 6), flat(toon('#E2B830')), 0.1, 0.27, 0.16);
  }
  ink(group);

  // heat wisps: three S-shaped strokes, no ink, scaled by warm
  const wispGroup = new THREE.Group();
  wispGroup.position.y = top + 0.05;
  group.add(wispGroup);
  const wispMat = toon(wispColor);
  const wispList = [-0.12, 0, 0.12].map((x, i) => {
    const curve = new THREE.CatmullRomCurve3([0, 1, 2, 3, 4].map((k) => new THREE.Vector3(0.05 * Math.sin(k * 1.6 + i), k * 0.08, 0)));
    const m = mesh(new THREE.TubeGeometry(curve, 16, 0.022, 5, false), wispMat, x, 0, 0, wispGroup);
    m.userData.noInk = true;
    return m;
  });
  wispGroup.visible = wisps;

  // state: warm 0..1 grows the wisps (0 hides them). The wisps rise and sway as a function of t only.
  function update(t: number, state: {warm?: number} = {}): void {
    const w = clamp01(state.warm ?? warm);
    wispGroup.visible = wisps && w > 0.01;
    wispList.forEach((m, i) => {
      const phase = (t * 0.8 + i / 3) % 1;
      m.position.y = phase * 0.12;
      m.scale.set(w, w * (0.6 + 0.4 * Math.sin(Math.PI * phase)), w);
    });
  }
  update(0);
  return {group, update};
}

/** The 4 foods on the shelves of the fridge: kind, x, y, scale, in the fridge frame (z is -0.05). */
export const FOODS: [FoodKind, number, number, number][] = [
  ['bowl', -0.3, 1.77, 1],
  ['apple', 0.32, 1.77, 0.9],
  ['milk', -0.33, 0.97, 0.8],
  ['cheese', 0.33, 0.97, 1],
];

/** The pop scale of item i when the cluster pops in from `start` (seconds), 1 when pop is null. */
export function foodScale(i: number, t: number, popFrom: number | null): number {
  return popFrom === null ? 1 : pop(t, popStart(i, FOODS.length, popFrom));
}

/** World point above item i, for a callout or a mark. `at` is the position of the fridge that holds the foods. */
export function foodTop(i: number, at: Vec3, t = Infinity, popFrom: number | null = null): Vec3 {
  const [kind, x, y, s] = FOODS[i];
  const k = s * Math.max(foodScale(i, t, popFrom), 1e-4);
  return [at[0] + x, at[1] + y + FOOD_TOP[kind] * k, at[2] - 0.05];
}

export type FoodsState = {t: number; warm?: number; shown?: boolean; popFrom?: number | null};

function makeFoods(wisps: boolean) {
  const group = new THREE.Group();
  const items = FOODS.map(([kind, x, y, s]) => {
    const item = makeFood({kind, wisps, warm: 0});
    item.group.position.set(x, y, -0.05);
    item.group.scale.setScalar(s);
    group.add(item.group);
    return item;
  });
  return {group, items};
}

/**
 * The 4 foods of the fridge in the fridge frame: place the component at the fridge. warm grows the wisps, shown false
 * hides the foods, popFrom pops them in one after another from that local time.
 */
export const Foods: FC<{state: FoodsState; wisps?: boolean; position?: Vec3}> = ({state, wisps = true, position}) => {
  const foods = useModel(() => makeFoods(wisps), [wisps]);
  const {t, warm = 0, shown = true, popFrom = null} = state;
  foods.items.forEach((item, i) => {
    item.update(t, {warm});
    const s = foodScale(i, t, popFrom);
    item.group.visible = shown && s > 0;
    item.group.scale.setScalar(FOODS[i][3] * Math.max(s, 1e-4));
  });
  return <primitive object={foods.group} {...(position ? {position} : {})} />;
};
