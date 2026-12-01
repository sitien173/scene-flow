// A solid-state drive card: a dark board with glowing green traces, four memory chips, a controller chip, and a
// gold-chrome edge connector. Lies flat on y = 0, long side along x.
export function ssd(kit, { length = 4, width = 1.1 } = {}) {
  const { THREE } = kit;
  const group = new THREE.Group();
  const board = new THREE.Mesh(new THREE.BoxGeometry(length, 0.06, width), kit.plastic("#1E2A24", { roughness: 0.5 }));
  board.position.y = 0.03;
  group.add(board);
  const chips = [];
  const xs = [-1.15, -0.45, 0.25, 0.95];
  xs.forEach((x, i) => {
    const chip = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.08, 0.7), kit.plastic("#15171B", { roughness: 0.35 }));
    chip.position.set(x, 0.1, 0);
    chip.name = "chip-" + i;
    group.add(chip);
    chips.push(chip);
  });
  const ctrl = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.07, 0.4), kit.metal("#3A3F48", { roughness: 0.25 }));
  ctrl.position.set(1.6, 0.095, 0);
  group.add(ctrl);
  const pins = new THREE.Group();
  for (let i = 0; i < 18; i++) {
    const pin = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.065, 0.12), kit.chrome("#E8C77A", { roughness: 0.18 }));
    pin.position.set(-length / 2 + 0.05, 0.03, -0.45 + i * 0.053);
    pins.add(pin);
  }
  group.add(pins);
  const traces = new THREE.Group();
  const trace = kit.glow("green", 0);
  xs.forEach(x => {
    const line = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.005, width * 0.8), trace);
    line.position.set(x + 0.33, 0.062, 0);
    traces.add(line);
  });
  const bus = new THREE.Mesh(new THREE.BoxGeometry(length * 0.8, 0.005, 0.02), trace);
  bus.position.set(0.1, 0.062, width * 0.42);
  traces.add(bus);
  group.add(traces);
  kit.shade(group);
  return {
    group, chips, trace,
    // light the traces at 0..1
    update(t, { lit = 0 } = {}) { trace.emissiveIntensity = 2.4 * lit; },
  };
}
