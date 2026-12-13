// Sentence 5: a hard cut to the stream at the mountain foot; the camera follows the water down to the river.
import { valleyWorld, VIEWS } from "./valley/valley.js";

export async function build(kit) {
  const world = await kit.world("valley", valleyWorld);
  const camera = kit.camera(VIEWS.stream);
  const river = kit.beat("river");
  return {
    scene: world.scene,
    camera,
    update(t) {
      kit.glide(camera, t, { from: VIEWS.stream, to: VIEWS.mouth, start: 0.3, dur: Math.max(1, river - 0.3) });
    },
  };
}
