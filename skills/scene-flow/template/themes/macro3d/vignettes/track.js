// Sentence 5: the camera rises over the same grid with soft ends; on "rãnh" a glowing track grows along the cells
// and each stop lights green as the line reaches it.
export async function build(kit) {
  const world = await kit.world("bits", (await import("./bits.js")).bitsWorld);
  const d = kit.frameDistance(4, 4);
  const pose = { pos: [0.2, d * 0.85, 0.2 + d * 0.32], look: [0.2, 0, 0], fov: 35 };
  const camera = kit.camera(pose);
  const track = kit.beat("track");
  const points = [];
  for (let k = 0; k <= 6; k++) {
    const a = -1.1 + k * 0.37;
    points.push([0.2 + 2.6 * Math.sin(a), 0.2, 2.2 - 2.6 * Math.cos(a)]);
  }
  const path = kit.pathGrow(points, { start: track - 0.1, perSegment: kit.frames(4) });
  kit.group.add(path.group);
  return {
    scene: world.scene,
    camera,
    hero: path.group,
    update(t) {
      kit.setPose(camera, pose);
      kit.dissolve(world.before, world.after, 1, 0);   // the cells keep their flipped state from the shot before
      kit.rimFlash(world.rim.children, -1, 0);
      path.update(t, camera);
    },
  };
}
