// A server tower: a dark cabinet with glowing blade slots and status LEDs that blink in a seeded pattern
// and turn red, blade by blade, as alert rises.
import type {FC} from 'react';
import * as THREE from 'three';
import {useVignetteClock} from '../../theme/kit/frame';
import {glow, halo, neon, PALETTE, useModel} from '../../theme/kit/look';
import {rand} from '../../theme/kit/motion';

export type ServerTowerProps = {
  seed?: number;
  /** Blade slots in the cabinet. */
  units?: number;
  color?: string;
  ledColor?: string;
  alertColor?: string;
  /** 0..1. A blade turns red once alert passes its seeded order. */
  alert?: number;
  position?: [number, number, number];
  rotation?: [number, number, number];
};

export function makeServerTower({
  units = 8,
  color = PALETTE.primary,
  ledColor = PALETTE.good,
  alertColor = PALETTE.bad,
  seed = 1,
}: {units?: number; color?: string; ledColor?: string; alertColor?: string; seed?: number} = {}) {
  const r = rand(seed);
  const unitH = 0.2;
  const h = units * unitH + 0.2;
  const group = new THREE.Group();

  const cabinet = new THREE.Mesh(new THREE.BoxGeometry(0.9, h, 0.7), neon(color, {bottom: 0, top: h, rimGain: 1.5}));
  cabinet.position.y = h / 2;
  const cap = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.05, 0.76), glow(color, 1.8));
  cap.position.y = h + 0.025;
  group.add(cabinet, cap, halo(color, 0.9, 0.9));

  const idle = new THREE.Color(ledColor).multiplyScalar(2.2);
  const hot = new THREE.Color(alertColor).multiplyScalar(2.6);
  const blades = Array.from({length: units}, (_, k) => {
    const yk = 0.15 + k * unitH + unitH / 2;
    const slot = new THREE.Mesh(
      new THREE.BoxGeometry(0.66, 0.035, 0.01),
      new THREE.MeshBasicMaterial({color: idle.clone().multiplyScalar(0.5)}),
    );
    slot.position.set(-0.06, yk, 0.356);
    const led = new THREE.Mesh(new THREE.CircleGeometry(0.03, 12), new THREE.MeshBasicMaterial({color: idle.clone()}));
    led.position.set(0.34, yk, 0.357);
    group.add(slot, led);
    return {slot, led, rate: 2 + r() * 5, phase: r() * 6.28, order: r()};
  });

  // update(t, alert): alert 0..1. A blade turns red once alert passes its seeded order.
  function update(t: number, alert = 0): void {
    for (const b of blades) {
      const red = alert > b.order * 0.9 ? 1 : 0;
      const on = Math.sin(t * b.rate + b.phase) > -0.3 ? 1 : 0.25;
      (b.led.material as THREE.MeshBasicMaterial).color.copy(red ? hot : idle).multiplyScalar(red ? 1 : on);
      (b.slot.material as THREE.MeshBasicMaterial).color
        .copy(red ? hot : idle)
        .multiplyScalar(0.45 + 0.1 * Math.sin(t * 2 + b.phase));
    }
  }
  update(0);
  return {group, update};
}

export const ServerTower: FC<ServerTowerProps> = ({seed = 1, units, color, ledColor, alertColor, alert, position, rotation}) => {
  const clock = useVignetteClock();
  const model = useModel(() => makeServerTower({units, color, ledColor, alertColor, seed}), [units, color, ledColor, alertColor, seed]);
  model.update(clock.t, alert);
  return <primitive object={model.group} {...(position ? {position} : {})} {...(rotation ? {rotation} : {})} />;
};
