// Sentence 8: a zoom through the stack flashes one white frame and cuts to a solid-state drive on the glossy floor,
// opening out of focus; the camera pulls back and the board's traces light on "thể rắn".
import { ssd } from "./ssd/ssd.js";

export async function build(kit) {
  const world = await kit.world("ssd", k => {
    const scene = k.stage("floor", { tiles: 24 });
    const card = ssd(k);
    card.group.position.y = 0.01;
    scene.add(card.group);
    return { scene, card };
  });
  const d = kit.frameDistance(4.4, 3);
  const from = { pos: [0.6, d * 0.3, d * 0.42], look: [0.3, 0.1, 0], fov: 35 };
  const to = { pos: [0, d * 0.48, d * 0.78], look: [0, 0.1, 0], fov: 35 };
  const camera = kit.camera(from);
  const solid = kit.beat("solid");
  kit.label({ text: "SSD", anchor: world.card.chips[1], dy: -200, at: solid + 0.1, hold: 1.4 });
  return {
    scene: world.scene,
    camera,
    hero: world.card.group,
    update(t) {
      kit.reveal(camera, t, { from, to, start: 0 });
      world.card.update(t, { lit: kit.ease(kit.progress(t, solid, 0.4), "out") });
    },
  };
}
