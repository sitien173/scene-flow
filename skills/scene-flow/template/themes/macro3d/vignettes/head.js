// Sentence 3: the near edge of the platter wipes across the lens into the drive; the camera pushes in and stops
// hard on the read head. On "lướt" the magnifier pops out of the head gap and types the flying height.
import { drive } from "./drive/drive.js";

export function driveWorld(k) {
  const scene = k.stage("studio");
  const unit = drive(k, { radius: 2 });
  scene.add(unit.group);
  return { scene, unit };
}

export async function build(kit) {
  const world = await kit.world("drive", driveWorld);
  const unit = world.unit;
  // frame the read head: its world position with the arm at rest, then a close pose and a wider start pose
  unit.update(0, { swing: 0.62 });
  unit.group.updateMatrixWorld(true);
  const tip = unit.tip.getWorldPosition(new kit.THREE.Vector3()).toArray();
  const near = kit.frameDistance(1.1, 1.1), wide = kit.frameDistance(3.4, 3.4);
  const at = (p, d, up, side) => ({ pos: [p[0] + side * d, p[1] + up * d, p[2] + 0.8 * d], look: p, fov: 35 });
  const from = at([tip[0] - 0.6, tip[1], tip[2] - 0.8], wide, 0.55, 0.35);
  const to = at(tip, near, 0.32, 0.45);
  const camera = kit.camera(to);
  const gap = kit.beat("gap");
  kit.magnifier({ anchor: unit.tip, at: gap, hold: 2.2, value: "0,000003", unit: "milimet", zoom: 3.2,
    scan: { at: gap + 1.0 } });
  return {
    scene: world.scene,
    camera,
    hero: unit.hero,
    portal: () => unit.tip,
    update(t) {
      kit.pushStop(camera, t, { from, to, start: 0.15 });
      unit.update(t, { angle: t * 0.6, swing: 0.62 - 0.05 * kit.ease(kit.progress(t, kit.beat("glide"), 1.2), "inOut") });
    },
  };
}
