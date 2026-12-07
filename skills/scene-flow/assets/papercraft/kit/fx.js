// Particles as a pure function of time: each one loops between two heights at its own seeded speed and phase, so
// any frame renders alone. Rain falls from the cloud to the page; vapour rises from the water. Every particle is a
// small printed paper piece, never a glow or a sprite.
import * as THREE from "three";
import { rng } from "./paperkit-2d.js";
import { paperMaterial } from "./paperkit-3d.js";

// shape: outline [[x, y], ...] in units; area { x0, x1, z0, z1 }; from, to: the heights each particle travels between
// (from > to falls); speed: units per second; drift: sideways units per second (wind); face: yaw in radians toward
// the camera. update(t, amount) shows the first amount (0..1) of the particles.
export function particles({ shape, color = "#7fb0d0", area, from = 10, to = 0, count = 120, speed = 6, drift = 0,
                            seed = 1, face = 0, thickness = 0.04 }) {
  const r = rng(seed);
  const outline = new THREE.Shape(shape.map(([x, y]) => new THREE.Vector2(x, y)));
  const geo = new THREE.ExtrudeGeometry(outline, { depth: thickness, bevelEnabled: false, curveSegments: 2 });
  const mesh = new THREE.InstancedMesh(geo, paperMaterial({ color }), count);
  mesh.castShadow = true;
  mesh.frustumCulled = false;
  const span = Math.abs(from - to) || 1;
  const rows = Array.from({ length: count }, () => ({
    x: area.x0 + r() * (area.x1 - area.x0), z: area.z0 + r() * (area.z1 - area.z0),
    phase: r() * span, v: speed * (0.8 + r() * 0.4), tilt: (r() - 0.5) * 0.4,
  }));
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3();
  function update(t, amount = 1) {
    const n = Math.max(0, Math.min(count, Math.round(count * amount)));
    mesh.count = n;
    for (let i = 0; i < n; i++) {
      const row = rows[i];
      const d = (row.phase + row.v * t) % span;
      p.set(row.x + drift * d / row.v, from > to ? from - d : from + d, row.z);
      q.setFromEuler(e.set(0, face, row.tilt));
      mesh.setMatrixAt(i, m.compose(p, q, s));
    }
    mesh.instanceMatrix.needsUpdate = true;
  }
  update(0, 0);
  return { mesh, update };
}

// A raindrop and a vapour curl, in units, standing on y = 0.
export const DROP = [[0, 0], [0.09, 0.08], [0.12, 0.2], [0.07, 0.32], [0, 0.42], [-0.07, 0.32], [-0.12, 0.2], [-0.09, 0.08]];
export const CURL = [[-0.18, 0], [0.18, 0], [0.22, 0.12], [0.1, 0.26], [0.2, 0.4], [0.06, 0.5], [-0.06, 0.4], [-0.16, 0.3], [-0.06, 0.16], [-0.2, 0.1]];
