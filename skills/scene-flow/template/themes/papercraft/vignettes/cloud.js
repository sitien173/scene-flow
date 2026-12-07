// Sentence 3: the camera glides up to the mountains; vapour keeps rising and three clouds rise on "mây".
import { valleyWorld, VIEWS, cloudCard } from "./valley/valley.js";

export async function build(kit) {
  const world = await kit.world("valley", valleyWorld);
  const camera = kit.camera(VIEWS.peaks);
  const at = kit.beat("cloud") - 0.15;
  [[-9, -42, 61], [0, -46, 62], [8, -43, 63]].forEach(([x, z, seed], i) => {
    const [pts, paint] = cloudCard(kit, seed, { cy: 10 + i * 0.8 });
    kit.pop(pts, paint, { x, z, yaw: 0, at: at + i * 0.08 });
  });
  const vapour = kit.particles({ shape: kit.CURL, color: kit.PALETTE.cloud, area: { x0: -10, x1: 8, z0: -40, z1: -28 },
                                 from: 0.5, to: 9, count: 40, speed: 1.4, seed: 6 });
  kit.group.add(vapour.mesh);
  return {
    scene: world.scene,
    camera,
    update(t) {
      vapour.update(t, 1 - kit.smootherstep(at, at + 1.5, t));
    },
  };
}
