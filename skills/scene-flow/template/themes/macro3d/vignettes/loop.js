// Sentence 10: a blown-out cut onto the mirror face, pulling back to the opening pose of the hero platter, which turns
// again on "quay"; the shot fades to black into the end card, closing the loop.
import { heroWorld, HERO_POSE } from "./open.js";

export async function build(kit) {
  const world = await kit.world("hero", heroWorld);
  const pose = HERO_POSE(kit);
  const camera = kit.camera(pose);
  const spin = kit.beat("spin");
  return {
    scene: world.scene,
    camera,
    hero: world.turn,
    update(t) {
      kit.setPose(camera, pose);
      kit.turntable(world.turn, t, { start: spin - 0.2, degrees: 90, base: -45 });
    },
  };
}
