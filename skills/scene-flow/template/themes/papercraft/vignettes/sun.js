// Sentence 2: the camera glides to the river; the sun rises on "sưởi" and vapour curls rise from the water on "bốc".
import { valleyWorld, VIEWS, sunCard } from "./valley/valley.js";

export async function build(kit) {
  const world = await kit.world("valley", valleyWorld);
  const camera = kit.camera(VIEWS.river);
  const [pts, paint] = sunCard(kit);
  kit.pop(pts, paint, { x: 7, z: -24, yaw: -8, at: kit.beat("warm") - 0.1 });
  const vapour = kit.particles({ shape: kit.CURL, color: kit.PALETTE.cloud, area: { x0: -3, x1: 7, z0: -16, z1: -2 },
                                 from: 0.3, to: 10, count: 50, speed: 1.6, seed: 5 });
  kit.group.add(vapour.mesh);
  const rise = kit.beat("rise");
  return {
    scene: world.scene,
    camera,
    update(t) {
      vapour.update(t, kit.smootherstep(rise, rise + 1.2, t));
    },
  };
}
