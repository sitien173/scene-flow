// Sentence 6: the camera glides back to the whole valley and the sun rises again on "lặp".
import { valleyWorld, VIEWS, sunCard } from "./valley/valley.js";

export async function build(kit) {
  const world = await kit.world("valley", valleyWorld);
  const camera = kit.camera(VIEWS.wideIn);
  const [pts, paint] = sunCard(kit, 42);
  kit.pop(pts, paint, { x: 8, z: -28, yaw: -10, at: kit.beat("again") - 0.1 });
  return { scene: world.scene, camera, update() {} };
}
