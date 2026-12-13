// Sentence 9: the defocus bridge tilts away from the board into a macro grid of memory cells. On "điện tích" a
// charge pops into each cell of the front row; on "tỷ" the camera pulls back with a tilt over the whole field.
export async function build(kit) {
  const { THREE } = kit;
  const world = await kit.world("cells", k => {
    const scene = k.stage("macro");
    const base = new THREE.Mesh(new THREE.BoxGeometry(40, 0.1, 40), k.metal("metal"));
    base.position.y = -0.05;
    scene.add(base);
    const geo = new THREE.BoxGeometry(0.42, 0.9, 0.42);
    const mesh = new THREE.InstancedMesh(geo, k.porcelain(), 15 * 15);
    const m = new THREE.Matrix4();
    let n = 0;
    for (let i = 0; i < 15; i++) for (let j = 0; j < 15; j++) mesh.setMatrixAt(n++, m.makeTranslation(-4.2 + i * 0.6, 0.45, -4.2 + j * 0.6));
    mesh.castShadow = mesh.receiveShadow = true;
    scene.add(mesh);
    return { scene, mesh };
  });
  const charge = kit.beat("charge"), many = kit.beat("many");
  const charges = [];
  for (let i = 0; i < 5; i++) {
    const c = new THREE.Mesh(new THREE.SphereGeometry(0.13, 20, 14), kit.glow("green", 2.6));
    c.position.set(-1.2 + i * 0.6, 1.08, 1.2 + 0.6);
    kit.group.add(c);
    charges.push(c);
  }
  const d = kit.frameDistance(3, 3);
  const from = { pos: [0, 1.6, 1.8 + d * 0.5], look: [0, 0.8, 1.2], fov: 35 };
  const to = { pos: [0, 4.6, 1.8 + d * 0.95], look: [0, 0.4, -0.4], fov: 35 };
  const camera = kit.camera(from);
  return {
    scene: world.scene,
    camera,
    hero: charges,
    update(t) {
      kit.pullTilt(camera, t, { from, to, start: many - 0.1 });
      charges.forEach((c, i) => kit.popIn(c, t, charge + i * kit.frames(3)));
    },
  };
}
