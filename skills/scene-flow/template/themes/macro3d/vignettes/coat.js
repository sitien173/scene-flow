// Sentence 2: a push into the platter dissolves into the macro surface. The magnetic layer rises out of the
// surface as a sheet of glowing dots on "từ tính"; the title names it.
export async function build(kit) {
  const { THREE } = kit;
  const world = await kit.world("surface", k => {
    const scene = k.stage("macro");
    const plate = new THREE.Mesh(new THREE.BoxGeometry(40, 0.2, 40), k.mirror("mirror"));
    plate.position.y = -0.1;
    plate.receiveShadow = true;
    scene.add(plate);
    return { scene };
  });
  const layer = kit.beat("layer");
  const sheet = kit.particleSheet({ width: 5, depth: 4, pitch: 0.17, size: 0.05, start: layer - 0.2, from: "z" });
  sheet.group.position.y = 0.06;
  kit.group.add(sheet.group);
  const d = kit.frameDistance(4, 3, { fill: 0.9 });
  const from = { pos: [0, d * 0.45, d * 0.75], look: [0, 0, -0.6], fov: 35 };
  const to = { pos: [0.3, d * 0.36, d * 0.62], look: [0, 0, -0.4], fov: 35 };
  const camera = kit.camera(from);
  kit.title({ text: "Lớp từ tính", sub: "mỏng hơn tóc 1.000 lần", x: kit.W / 2, y: kit.H > kit.W ? 560 : 220, at: kit.beat("thin"), hold: 1.4 });
  return {
    scene: world.scene,
    camera,
    hero: sheet.group,
    update(t) {
      kit.drift(camera, t, { from, to, dur: 4 });
      sheet.update(t);
    },
  };
}
