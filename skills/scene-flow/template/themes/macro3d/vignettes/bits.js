// Sentence 4: a cut on motion lands in the macro grid of magnetic cells. On "bit" one row of cells flashes and a label
// names it; on "đổi" the flipped cells dissolve to their new state.
export function bitsWorld(k) {
  const { THREE } = k;
  const scene = k.stage("macro");
  const base = new THREE.Mesh(new THREE.BoxGeometry(30, 0.1, 30), k.metal("metal"));
  base.position.y = -0.05;
  base.receiveShadow = true;
  scene.add(base);
  const geo = new THREE.BoxGeometry(0.34, 0.12, 0.5);
  const zero = k.plastic("ping", { roughness: 0.3 }), one = k.plastic("green-soft", { roughness: 0.3 });
  const before = new THREE.Group(), after = new THREE.Group(), cells = [];
  const pattern = (i, j) => (i * 7 + j * 3) % 5 < 2;
  for (let i = 0; i < 9; i++) for (let j = 0; j < 12; j++) {
    const x = -2 + i * 0.5, z = -3 + j * 0.6;
    const a = new THREE.Mesh(geo, pattern(i, j) ? one : zero);
    a.position.set(x, 0.06, z);
    before.add(a);
    const flip = (i + j) % 3 === 0;
    const b = new THREE.Mesh(geo, (pattern(i, j) !== flip) ? one.clone() : zero.clone());
    b.position.set(x, 0.06, z);
    after.add(b);
    cells.push({ i, j, x, z });
  }
  after.traverse(n => { if (n.material) n.material = n.material.clone(); });
  // the row that flashes when it is named, as thin emissive frames over the cells
  const rim = new THREE.Group();
  const rimMat = k.glow("ping", 0);
  for (let i = 0; i < 9; i++) {
    const f = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.02, 0.56), rimMat);
    f.position.set(-2 + i * 0.5, 0.135, -3 + 6 * 0.6);
    rim.add(f);
  }
  scene.add(before, after, rim);
  k.shade(before); k.shade(after);
  return { scene, before, after, rim, cells, row: [0, 0.14, -3 + 6 * 0.6] };
}

export async function build(kit) {
  const world = await kit.world("bits", bitsWorld);
  const d = kit.frameDistance(3.2, 3.2);
  const from = { pos: [-1.6, d * 0.42, 0.6 + d * 0.62], look: [0, 0, 0.3], fov: 35 };
  const to = { pos: [0.4, d * 0.38, 0.4 + d * 0.58], look: [0.2, 0, 0.4], fov: 35 };
  const camera = kit.camera(from);
  const bit = kit.beat("bit"), flip = kit.beat("flip");
  kit.label({ text: "1 bit", anchor: world.row, dy: -180, at: bit, hold: 1.2 });
  return {
    scene: world.scene,
    camera,
    hero: world.before,
    update(t) {
      kit.drift(camera, t, { from, to, start: -0.6, dur: 4 });
      kit.rimFlash(world.rim.children, t, bit);
      kit.dissolve(world.before, world.after, t, flip);
    },
  };
}
