// Sentence 1: the page lies flat, the valley rises on its hinges (the stage plays the open), then a slow push in.
import { valleyWorld, VIEWS } from "./valley/valley.js";

export async function build(kit) {
  const world = await kit.world("valley", valleyWorld);
  const camera = kit.camera(VIEWS.wide);
  return {
    scene: world.scene,
    camera,
    update(t) {
      kit.glide(camera, t, { from: VIEWS.wide, to: VIEWS.wideIn, start: 1.8, dur: 3.2 });
    },
  };
}
