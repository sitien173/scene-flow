// A hard-disk platter: a dark mirror face that turns white where it catches the softboxes, a polished chrome rim,
// and a chrome hub with six clamp screws. Lies flat on y = 0, centred on the origin.
export function platter(kit, { radius = 2, thickness = 0.06, face = "mirror" } = {}) {
  const { THREE } = kit;
  const group = new THREE.Group();
  const spin = new THREE.Group();
  group.add(spin);
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, thickness, 160, 1),
    [kit.chrome("#E9ECF1"), kit.mirror(face), kit.mirror(face)]);
  disc.position.y = thickness / 2;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(radius, thickness * 0.55, 16, 160), kit.chrome("#F2F4F7"));
  rim.rotation.x = Math.PI / 2;
  rim.position.y = thickness / 2;
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.22, radius * 0.24, thickness * 3, 64), kit.chrome("#DDE1E7", { roughness: 0.12 }));
  hub.position.y = thickness * 1.5;
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.08, radius * 0.08, thickness * 3.6, 32), kit.metal("metal", { roughness: 0.2 }));
  cap.position.y = thickness * 1.8;
  spin.add(disc, rim, hub, cap);
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3;
    const screw = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.025, radius * 0.025, thickness * 3.3, 12), kit.metal("metal", { roughness: 0.25 }));
    screw.position.set(Math.cos(a) * radius * 0.15, thickness * 1.7, Math.sin(a) * radius * 0.15);
    spin.add(screw);
  }
  kit.shade(group);
  return {
    group,
    // turn the platter to angle radians (its spin; the turntable move turns the whole group)
    update(t, { angle = 0 } = {}) { spin.rotation.y = angle; },
  };
}
