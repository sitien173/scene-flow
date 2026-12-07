// Sentence 4: a fold: the white clouds fold flat, grey clouds rise in their place, and rain falls on "mưa".
import { valleyWorld, VIEWS, cloudCard } from "./valley/valley.js";

export async function build(kit) {
  const world = await kit.world("valley", valleyWorld);
  const camera = kit.camera(VIEWS.storm);
  [[-8, -40, 71], [1, -43, 72], [9, -41, 73]].forEach(([x, z, seed], i) => {
    const [pts, paint] = cloudCard(kit, seed, { dark: true, rx: 4, cy: 8.8 + i * 0.5 });
    kit.pop(pts, paint, { x, z, yaw: 0 });
  });
  const rain = kit.particles({ shape: kit.DROP, color: kit.PALETTE.rain, area: { x0: -14, x1: 14, z0: -44, z1: -30 },
                               from: 8, to: 0, count: 160, speed: 9, drift: -0.6, seed: 7 });
  kit.group.add(rain.mesh);
  const pour = kit.beat("pour");
  return {
    scene: world.scene,
    camera,
    update(t) {
      rain.update(t, kit.smootherstep(pour - 0.8, pour + 0.4, t));
    },
  };
}
