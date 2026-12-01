// Sentence 1: the film opens out of black on the hero platter standing in the empty studio (open: light-up and
// pull-back). On "đĩa gương" it turns on its turntable and a glint runs over the mirror; the title card wipes in.
import { platter } from "./platter/platter.js";

export function heroWorld(k) {
  const scene = k.stage("studio");
  const disc = platter(k, { radius: 2 });
  const stand = new k.THREE.Group();
  stand.position.y = 2.3;
  stand.rotation.x = Math.PI / 2 - 0.32;   // on edge, leaning back toward the camera
  stand.add(disc.group);
  const turn = new k.THREE.Group();
  turn.add(stand);
  scene.add(turn);
  return { scene, disc, turn, top: [0, 4.4, 0] };
}

export const HERO_POSE = (k) => {
  const d = k.frameDistance(4.6, 5.4);
  return { pos: [0, 2.6, d], look: [0, 2.25, 0], fov: 35 };
};

export async function build(kit) {
  const world = await kit.world("hero", heroWorld);
  const pose = HERO_POSE(kit);
  const camera = kit.camera(pose);
  const disc = kit.beat("disc");
  kit.title({ text: "Đĩa từ", sub: "nơi ảnh của bạn nằm", anchor: world.top, dy: -40, at: disc + 0.1, hold: 1.6 });
  return {
    scene: world.scene,
    camera,
    hero: world.turn,
    portal: () => world.turn,
    update(t) {
      kit.setPose(camera, pose);
      kit.turntable(world.turn, t, { start: disc - 0.2, degrees: 90, base: -45 });
      world.disc.update(t, { angle: 0 });
    },
  };
}
