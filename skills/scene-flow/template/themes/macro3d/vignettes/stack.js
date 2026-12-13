// Sentence 7: an iris opens from the dot onto a stack of platters; one platter drops onto the stack per beat, and
// on "tăng" a glowing capacity column grows out of the stack's top, holds, and folds back.
import { platter } from "./platter/platter.js";

export async function build(kit) {
  const { THREE } = kit;
  const world = await kit.world("stack", k => ({ scene: k.stage("studio") }));
  const more = kit.beat("more"), grow = kit.beat("grow");
  const times = [-1, -1, more, more + 0.3, more + 0.6, more + 0.9];
  const pile = kit.stack(i => platter(kit, { radius: 1.6 }).group, times, { step: 0.28, drop: 1.4 });
  const column = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 2.4, 48), kit.glow("green", 1.6, { opacity: 0.85 }));
  column.geometry.translate(0, 1.2, 0);
  column.position.y = 1.75;
  kit.group.add(pile.group, column);
  const d = kit.frameDistance(4, 5);
  const from = { pos: [0, 1.6, d * 0.72], look: [0, 0.7, 0], fov: 35 };
  const to = { pos: [0, 3.2, d * 0.95], look: [0, 1.6, 0], fov: 35 };
  const camera = kit.camera(from);
  return {
    scene: world.scene,
    camera,
    hero: pile.group,
    portal: () => column,
    update(t) {
      kit.pullTilt(camera, t, { from, to, start: 0.1 });
      pile.update(t);
      kit.grow(column, t, { at: grow, hold: 1.0 });
    },
  };
}
