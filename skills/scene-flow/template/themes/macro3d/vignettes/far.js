// Sentence 6: the drive again; the camera pulls far away, fast out of the close-up and slowing for a long time,
// until the drive is a glowing dot in the dark studio. The next shot opens out of that dot.
export async function build(kit) {
  const world = await kit.world("drive", (await import("./head.js")).driveWorld);
  const unit = world.unit;
  const d = kit.frameDistance(3, 3);
  const from = { pos: [0.9, d * 0.35, d * 0.5], look: [0, 0.1, 0.3], fov: 35 };
  const to = { pos: [0, 26, 34], look: [0, 0, 0], fov: 35 };
  const camera = kit.camera(from);
  const center = new kit.THREE.Object3D();
  center.position.set(0.3, 0.2, 0.5);
  world.scene.add(center);
  const dot = kit.locator(center, { near: 14, far: 34, px: 26 });
  kit.group.add(dot.sprite);
  return {
    scene: world.scene,
    camera,
    hero: unit.hero,
    portal: () => center,
    update(t) {
      kit.longPull(camera, t, { from, to, start: 0.2, dur: 2.4 });
      unit.update(t, { angle: 1.2 + t * 0.6, swing: 0.57 });
      dot.update(t, camera);
    },
  };
}
