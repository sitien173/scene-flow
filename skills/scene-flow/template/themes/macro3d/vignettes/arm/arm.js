// A disk-drive actuator arm: a chrome pivot, a tapered brushed-metal arm, and the read head slider at its tip.
// The pivot sits at the origin; the arm points along -x. swing(angle) turns it about the pivot.
export function arm(kit, { length = 2.4, height = 0.3 } = {}) {
  const { THREE } = kit;
  const group = new THREE.Group();
  const swing = new THREE.Group();
  swing.position.y = height;
  group.add(swing);
  const pivot = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.3, height + 0.2, 48), kit.chrome("#E3E7EC", { roughness: 0.1 }));
  pivot.position.y = (height + 0.2) / 2;
  group.add(pivot);
  const shape = new THREE.Shape();
  shape.moveTo(0, -0.22);
  shape.lineTo(-length, -0.06);
  shape.lineTo(-length, 0.06);
  shape.lineTo(0, 0.22);
  shape.closePath();
  const blade = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.03, bevelEnabled: false }), kit.metal("#9AA1AC", { roughness: 0.3 }));
  blade.rotation.x = Math.PI / 2;
  blade.position.y = 0.03;
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.05, 0.12), kit.plastic("#2A2D33", { roughness: 0.3 }));
  head.position.set(-length, -0.02, 0);
  const tip = new THREE.Object3D();
  tip.position.set(-length, -0.05, 0);
  swing.add(blade, head, tip);
  kit.shade(group);
  return {
    group, head, tip,
    update(t, { angle = 0 } = {}) { swing.rotation.y = angle; },
  };
}
