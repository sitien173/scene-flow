// 3D effects measured on the reference (research SHOTS.md section 7). Each returns or sets state from t only.
import * as THREE from "three";
import { PALETTE, canvasTexture } from "./look.js";
import { clamp01, lerp, ease, pop, progress, viNumber, frames, hash } from "./motion.js";
import { H } from "./frame.js";

// World units per screen pixel for a point distance units from a camera of vertical fov degrees, at the frame height H.
export const pxToWorld = (px, distance = 8, fov = 35) => px * 2 * distance * Math.tan(fov * Math.PI / 360) / H;
const col = c => new THREE.Color(PALETTE[c] || c);

let haloTexture = null;
export function haloMap() {
  haloTexture ||= canvasTexture(128, 128, (g, w, h) => {
    const grad = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    grad.addColorStop(0, "rgba(255,255,255,1)");
    grad.addColorStop(0.25, "rgba(255,255,255,0.55)");
    grad.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
  });
  return haloTexture;
}

// Pop-in: scales object from 0 to its own scale with a small overshoot over dur seconds (6 frames) from start.
export function popIn(object, t, start = 0, { dur = frames(6) } = {}) {
  object.userData.baseScale ||= object.scale.clone();
  const s = pop(t, start, dur);
  object.visible = s > 0;
  object.scale.copy(object.userData.baseScale).multiplyScalar(Math.max(s, 1e-4));
}

// P04 rising particle layer: a grid of glowing dots fills a width x depth rectangle (local XZ, centred on the
// group) from one edge to the other over dur (28 frames). Each dot appears as the front passes, brightest at the
// front (dot-hot), then settles to the dot colour. Returns { group, update(t) }.
export function particleSheet({ width = 4, depth = 4, pitch = 0.16, size = 0.05, start = 0, dur = frames(28),
  from = "x", color = "dot", hot = "dot-hot", lift = 0.04 } = {}) {
  const nx = Math.max(1, Math.round(width / pitch)), nz = Math.max(1, Math.round(depth / pitch));
  const geo = new THREE.SphereGeometry(size, 10, 8);
  const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 1.5, 1.5) });   // above 1: the bright dots reach the bloom
  const mesh = new THREE.InstancedMesh(geo, mat, nx * nz);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const group = new THREE.Group();
  group.add(mesh);
  const base = col(color), bright = col(hot), c = new THREE.Color(), m = new THREE.Matrix4(), q = new THREE.Quaternion();
  const sc = new THREE.Vector3(), pos = new THREE.Vector3();
  const cells = [];
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
    const x = -width / 2 + (i + 0.5) * width / nx, z = -depth / 2 + (j + 0.5) * depth / nz;
    const edge = from === "x" ? i / nx : from === "-x" ? 1 - i / nx : from === "z" ? j / nz : 1 - j / nz;
    cells.push({ x, z, edge: clamp01(edge * 0.85 + 0.15 * hash(i * 31 + j * 7)) });
  }
  function update(t) {
    const front = progress(t, start, dur) * 1.15;
    group.visible = t >= start;
    cells.forEach((cell, k) => {
      const age = (front - cell.edge) / 0.15;
      const s = age <= 0 ? 1e-4 : Math.min(1, age);
      pos.set(cell.x, lift * (1 - ease(clamp01(age), "out")), cell.z);
      m.compose(pos, q, sc.setScalar(s));
      mesh.setMatrixAt(k, m);
      mesh.setColorAt(k, c.copy(bright).lerp(base, clamp01(age - 0.5)));
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }
  update(start - 1);
  return { group, update };
}

// P05 state dissolve: object a fades out while object b fades in over dur (9 frames), same camera.
export function dissolve(a, b, t, start = 0, { dur = frames(9) } = {}) {
  const x = ease(progress(t, start, dur), "inOut");
  const set = (o, k) => {
    o.visible = k > 0.001;
    o.traverse(n => {
      if (!n.material) return;
      for (const mat of [].concat(n.material)) {
        mat.userData.baseOpacity ??= mat.opacity;
        mat.transparent = k < 1 || mat.userData.baseOpacity < 1;
        mat.opacity = mat.userData.baseOpacity * k;
      }
    });
  };
  if (a) set(a, 1 - x);
  if (b) set(b, x);
  return x;
}

// P14 detail window: object grows from a point to full size over 34 frames, holds, and shrinks back over 17 frames.
export function grow(object, t, { at = 0, hold = 3, inDur = frames(34), outDur = frames(17) } = {}) {
  object.userData.baseScale ||= object.scale.clone();
  const up = ease(progress(t, at, inDur), "out");
  const down = ease(progress(t, at + inDur + hold, outDur), "in");
  const s = up * (1 - down);
  object.visible = s > 0.001;
  object.scale.copy(object.userData.baseScale).multiplyScalar(Math.max(s, 1e-4));
  return s;
}

// P15 growing light path: a translucent glowing tube grows segment by segment through points (world [x, y, z]),
// one segment every perSegment seconds from start; each node lights green (node colour) as the line reaches it.
// Returns { group, update(t), reached(t) -> number of nodes reached }.
export function pathGrow(points, { start = 0, perSegment = frames(12), radius = 0.04, color = "beam", node = "green-soft",
  nodeRadius = 0.12 } = {}) {
  const group = new THREE.Group();
  const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)), false, "catmullrom", 0);
  const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, Math.max(8, points.length * 24), radius, 10, false),
    new THREE.MeshStandardMaterial({ color: "#000000", emissive: col(color), emissiveIntensity: 1.8, transparent: true, opacity: 0.85 }));
  group.add(tube);
  const count = tube.geometry.index.count;
  const nodes = points.map(p => {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(nodeRadius, nodeRadius * 0.18, 8, 32),
      new THREE.MeshStandardMaterial({ color: col("panel"), emissive: col(node), emissiveIntensity: 0, roughness: 0.4 }));
    ring.position.set(...p);
    group.add(ring);
    return ring;
  });
  const segs = points.length - 1;
  const reached = t => Math.min(points.length, 1 + Math.floor(Math.max(0, t - start) / perSegment));
  function update(t, camera) {
    const x = clamp01((t - start) / (perSegment * segs));
    tube.visible = t >= start;
    tube.geometry.setDrawRange(0, Math.floor(count * x / 6) * 6);
    nodes.forEach((ring, i) => {
      const hit = start + i * perSegment;
      const k = t < hit ? 0 : 1 + 2.5 * (1 - ease(progress(t, hit, frames(8)), "out"));
      ring.material.emissiveIntensity = k;
      if (camera) ring.quaternion.copy(camera.quaternion);
    });
  }
  update(start - 1);
  return { group, update, reached, curve };
}

// P16 group rim flash: the emissive rims of a group light in the ping colour when the narration names the group;
// a 3-frame rise and a 15-frame fall (18 frames). Pass the meshes or materials to flash; a mesh passed in shows only
// while it glows.
export function rimFlash(targets, t, at, { color = "ping", peak = 2.4, base = 0 } = {}) {
  const rise = progress(t, at, frames(3)), fall = progress(t, at + frames(3), frames(15));
  const k = t < at ? base : base + (peak - base) * ease(rise, "out") * (1 - ease(fall, "inOut"));
  for (const target of [].concat(targets)) {
    const mat = target.isMaterial ? target : target.material;
    if (target.isMesh) target.visible = k > 0.01;
    if (!mat || !mat.emissive) continue;
    mat.emissive.copy(col(color));
    mat.emissiveIntensity = k;
  }
  return k;
}

// P22 locator dot: as the camera pulls away, the target becomes a white glowing dot whose size stays constant on
// screen. visible rises from distance near to far. Returns { sprite, update(t, camera) }.
export function locator(object, { near = 6, far = 14, px = 26, color = "#FFFFFF" } = {}) {
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloMap(), color, transparent: true, depthTest: false,
    depthWrite: false, blending: THREE.AdditiveBlending }));
  sprite.renderOrder = 5;
  const p = new THREE.Vector3();
  function update(t, camera) {
    object.updateWorldMatrix(true, false);
    object.getWorldPosition(p);
    sprite.position.copy(p);
    const d = camera.position.distanceTo(p);
    sprite.material.opacity = ease(clamp01((d - near) / (far - near)), "inOut");
    sprite.scale.setScalar(pxToWorld(px * 3, d, camera.fov));
    sprite.visible = sprite.material.opacity > 0.01;
  }
  return { sprite, update };
}

// P26 counting stack: copies drop onto a stack one at a time, one per time in times (seconds), each landing over
// 6 frames from drop units above. make(i) returns an Object3D; step is the height of one item.
export function stack(make, times, { step = 0.1, drop = 0.8 } = {}) {
  const group = new THREE.Group();
  const items = times.map((_, i) => { const o = make(i); group.add(o); return o; });
  function update(t) {
    items.forEach((o, i) => {
      const x = progress(t, times[i], frames(6));
      o.visible = t >= times[i];
      o.position.y = i * step + drop * (1 - ease(x, "in"));
    });
  }
  update(-1);
  return { group, items, update };
}

// A counter from `from` to `to` between start and start + dur; returns value(t) as text in the Vietnamese format.
export function counter({ from = 0, to = 100, start = 0, dur = 1.5, steps = 12, decimals = 0, prefix = "", suffix = "" } = {}) {
  return t => {
    const x = Math.floor(progress(t, start, dur) * steps) / steps;
    return prefix + viNumber(lerp(from, to, x), decimals) + suffix;
  };
}
