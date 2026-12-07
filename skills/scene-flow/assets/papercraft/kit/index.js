// The papercraft kit handed to every vignette's build(kit), and the stage helpers of template stage.part.
// Built on the papercraft skill's kit (paperkit-2d.js, paperkit-3d.js, paper-motion.js; MIT, see ../LICENSE): read
// that skill's references/structures.md, look.md and palettes.md before you design pieces.
//
// Vignette module vignettes/<id>.js:
//   export async function build(kit) -> { scene, camera, update(t) }
//   - scene: a shared world: const world = await kit.world("valley", k => valley(k)). kit.world(key, factory) runs
//     factory(kit) once per page and returns the same { scene, update?(time) } to every vignette that names key.
//     Pieces made inside the factory belong to the world; pieces made in build() belong to this vignette.
//   - camera: kit.camera(view); update(t) sets everything from t only, in local seconds.
//   The stage raises and folds every piece from vignettes.json: an open or a fold raises the pieces that come on
//   screen, a fold or a glide folds the pieces that leave. piece options at and fall (local seconds) time one piece
//   by hand, for example on a beat: kit.pop(pts, paint, { x, z, at: kit.beat("sun") }).
//
// World: stage({ bounds, ground, print(t), target, keyDir, lens }) -> { scene, lights, path }. print(t) paints the
//   ground sheet with t = { g, X, Z, ppu, rnd, washes(colours), torn(points, fill), ribbon(control, half, fill) }.
// Pieces: card(pts, paint, opts), cross(pts, paint, opts) (paperkit-3d makeCard and crossCard with the page's paper),
//   piece(node, { x, z, y, yaw, size, rest, sway, at, fall }) puts a node on a hinge, pop(pts, paint, { x, z, cross,
//   scale, card, ...piece }) does both, layers(x, z, rows, opts) stacks parallel cards (hills, banks).
// Camera (view = { target: [x, y, z], yaw, pitch, dist, fov }, degrees; authored for 16:9, a tall frame keeps the lens
//   on its short side and comes 1.3 x closer): camera(view), setView(cam, view), blendView(a, b, x),
//   glide(cam, t, { from, to, start, dur }). setView also moves kit.focus, the point the macro lens keeps sharp.
// Effects: particles({ shape, area, from, to, count, speed, drift, color, seed }) -> { mesh, update(t, amount) },
//   DROP and CURL outlines; sway(t, x, z, amp) wind angle; smootherstep, rng.
// Other: beat(name) -> local seconds of a beat; PALETTE, BG (look.json); W, H; P2, P3 (the papercraft kit modules).
import * as THREE from "three";
import * as P2 from "./paperkit-2d.js";
import * as P3 from "./paperkit-3d.js";
import { smootherstep, windSway } from "./paper-motion.js";
import { flapAt } from "./flap.js";
import { particles, DROP, CURL } from "./fx.js";
import { W, H } from "./frame.js";

export { flapAt, smootherstep };
export const PaperPost = P3.PaperPost;

const LOOK = globalThis.SF_LOOK || { palette: {}, background: {}, caption: {} };
export const PALETTE = LOOK.palette;
export const BG = LOOK.background;
const DEG = Math.PI / 180;
const FLAT = -Math.PI / 2 + 0.01;   // a folded card lies face up on the page, folded back from its hinge
const CLOSER = 1.3;                 // a frame taller than wide comes this much closer (papercraft formats.md)
// The key light's shadow box is the same for every world: enableSoftShadows patches three's shadow chunk once per page.
const SHADOW = { shadowExtent: 40, distance: 90, mapSize: 2048 };
export const LAND = 0.68;           // seconds a folding card takes to lie flat (FlapSpring, largest size)

// the macro lens of the papercraft harness, with this project's haze
export const LENS = { haze: BG.haze || "#d8bf8e", hazeStart: 34, hazeEnd: 95, hazeAmount: 0.3, focusBand: 0.3, ramp: 0.3,
  maxBlur: 18, tint: [1.03, 0.985, 0.98], saturation: 0.96, greenDesat: 0.3, exposure: 0.82, contrast: 1.18, vignette: 0.03 };

let PAPER = null, SOFT = false, SEED = 1;
const WORLDS = new Map();
let worldPieces = null;   // set while a world factory runs: its pieces belong to the world
let worldScene = null;    // the scene that factory's stage() made

// Called by the stage once, before any vignette builds.
export function initPaper(renderer) {
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.BasicShadowMap;   // the soft shadow patch reads raw depth
  P3.setPrintScale(Math.min(W, H) / 1080);
  P3.PAPER_LIGHT.leak.value.set(PALETTE.leak || "#a0602c");
  PAPER = P3.paperTextures(renderer, { color: PALETTE.stock || "#f6efe2", seed: 7 });
  PAPER.renderer = renderer;
  return PAPER;
}

// ---- camera ------------------------------------------------------------------------------------------------------
const tall = H > W;
function fovFor(fov) { return tall ? 2 * Math.atan(Math.tan(fov * DEG / 2) * H / W) / DEG : fov; }
const target = new THREE.Vector3();
export function applyView(camera, { target: tg = [0, 0, 0], yaw = 0, pitch = 48, dist = 40, fov = 28 }) {
  const d = tall ? dist / CLOSER : dist, cp = Math.cos(pitch * DEG);
  target.set(...tg);
  camera.position.set(tg[0] + d * cp * Math.sin(yaw * DEG), tg[1] + d * Math.sin(pitch * DEG), tg[2] + d * cp * Math.cos(yaw * DEG));
  camera.up.set(0, 1, 0);
  camera.lookAt(target);
  const f = fovFor(fov);
  if (camera.fov !== f) { camera.fov = f; camera.updateProjectionMatrix(); }
  camera.userData.bandScale = Math.tan(fov * DEG / 2) / Math.tan(f * DEG / 2);
  camera.updateMatrixWorld();
}
export function blendView(a, b, x) {
  const l = (p, q) => p + (q - p) * x;
  const ta = a.target || [0, 0, 0], tb = b.target || [0, 0, 0];
  const pick = (k, d) => [a[k] ?? d, b[k] ?? d];
  const [ya, yb] = pick("yaw", 0), [pa, pb] = pick("pitch", 48), [da, db] = pick("dist", 40), [fa, fb] = pick("fov", 28);
  return { target: ta.map((v, i) => l(v, tb[i])), yaw: l(ya, yb), pitch: l(pa, pb), dist: l(da, db), fov: l(fa, fb) };
}

// ---- pieces on hinges ----------------------------------------------------------------------------------------------
function makePiece(node, owner, { x = 0, z = 0, y = 0, yaw = null, size = null, rest = null, sway = 0, at = null, fall = null } = {}) {
  const r = P2.rng(SEED * 31 + 7);
  const yawG = new THREE.Group(), pivot = new THREE.Group();
  // nearer pieces lie on top of the flat stack: their fold line sits a hair higher
  yawG.position.set(x, y + 0.02 + (z + 100) * 0.0006, z);
  yawG.rotation.y = (yaw ?? (r() - 0.5) * 16) * DEG;   // hand placed: a card faces the camera within 8 degrees
  yawG.add(pivot);
  pivot.add(node);
  const box = new THREE.Box3().setFromObject(node);
  const h = {
    group: yawG, pivot, node, x, z, sway, at, fall, events: [], owner,
    size: size ?? Math.min(1, Math.max(0, (box.max.y - box.min.y) / 12)),   // 0 a tab .. 1 a page-sized flap
    rest: rest ?? (r() - 0.5) * 0.07,   // nothing stands plumb
    jit: r() * 0.035,
  };
  h.set = (p, time) => {
    const lift = Math.min(1, Math.max(0, p));
    pivot.rotation.x = FLAT + (h.rest - FLAT) * p - (h.sway ? windSway(time, x, z, { amp: h.sway, heroHeight: 3.6 }) * lift : 0);
    if (node.userData.follow) node.userData.follow(p);
  };
  h.set(0, 0);
  owner.push(h);
  SEED++;
  return h;
}

// ---- the printed page ----------------------------------------------------------------------------------------------
function printGround(scene, { bounds, ground, print, ppu = 18, seed = 20 }) {
  const G = bounds, gw = G.x1 - G.x0, gd = G.z1 - G.z0, Wp = Math.round(gw * ppu), Hp = Math.round(gd * ppu), rnd = P2.rng(seed);
  const c = document.createElement("canvas"); c.width = Wp; c.height = Hp;
  const g = c.getContext("2d");
  const X = x => (x - G.x0) * ppu, Z = z => (z - G.z0) * ppu;
  g.fillStyle = ground; g.fillRect(0, 0, Wp, Hp);
  const washes = (cols, n = 160) => {   // soft watercolour blotches with a wet edge
    for (let i = 0; i < n * gw * gd / 6000; i++) {
      const x = rnd() * Wp, y = rnd() * Hp, rad = (30 + rnd() * 300) * ppu / 22, col = cols[Math.floor(rnd() * cols.length)], a = 0.12 + rnd() * 0.16;
      const gr = g.createRadialGradient(x, y, 0, x, y, rad);
      gr.addColorStop(0, P2.rgba(col, a * 0.6)); gr.addColorStop(0.8, P2.rgba(col, a)); gr.addColorStop(0.9, P2.rgba(P2.shade(col, -0.15), a * 1.2)); gr.addColorStop(1, P2.rgba(col, 0));
      g.fillStyle = gr; g.fillRect(x - rad, y - rad, 2 * rad, 2 * rad);
    }
  };
  const torn = (pts, fill, fringe = "rgba(255,248,230,0.7)") => {   // a torn paper region: jittered edge, pale fibre fringe
    const out = [];
    for (let i = 0; i < pts.length; i++) {
      const [x0, z0] = pts[i], [x1, z1] = pts[(i + 1) % pts.length], L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.ceil(L / 0.18));
      for (let k = 0; k < n; k++) { const t = k / n, j = (rnd() - 0.5) * 0.12 + Math.sin((x0 + z0 + t * L) * 1.7) * 0.05; out.push([x0 + (x1 - x0) * t + j, z0 + (z1 - z0) * t + j]); }
    }
    g.beginPath(); out.forEach(([x, z], i) => (i ? g.lineTo(X(x), Z(z)) : g.moveTo(X(x), Z(z)))); g.closePath();
    g.fillStyle = fill; g.fill(); g.strokeStyle = fringe; g.lineWidth = 0.15 * ppu; g.stroke();
  };
  const ribbon = (ctrl, half, fill, fringe) => {   // a torn strip along a smooth route: rivers, roads, paths
    const line = P2.pathLine(ctrl), L = [], R = [], hw = typeof half === "function" ? half : () => half;
    line.pts.forEach(([x, z], i) => {
      const [ax, az] = line.pts[Math.max(0, i - 1)], [bx, bz] = line.pts[Math.min(line.pts.length - 1, i + 1)];
      const dx = bx - ax, dz = bz - az, n = Math.hypot(dx, dz) || 1, w = hw(i / (line.pts.length - 1));
      L.push([x - dz / n * w, z + dx / n * w]); R.push([x + dz / n * w, z - dx / n * w]);
    });
    torn([...L, ...R.reverse()], fill, fringe);
    return line;
  };
  const made = print ? print({ g, X, Z, ppu, rnd, washes, torn, ribbon, W: Wp, H: Hp }) : null;
  g.globalCompositeOperation = "multiply"; g.fillStyle = g.createPattern(PAPER.sheet, "repeat"); g.fillRect(0, 0, Wp, Hp);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = PAPER.map.anisotropy;
  const mat = P3.paperMaterial({ map: tex, normalMap: PAPER.normalMap.clone(), normalScale: 0.9 });
  mat.normalMap.repeat.set(gw / 5, gd / 5); mat.normalMap.needsUpdate = true;
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(gw, gd), mat);
  sheet.rotation.x = -Math.PI / 2; sheet.position.set((G.x0 + G.x1) / 2, 0, (G.z0 + G.z1) / 2); sheet.receiveShadow = true;
  const far = PAPER.map.clone(); far.repeat.set(160, 160); far.needsUpdate = true;   // plain card beyond the print
  const beyond = new THREE.Mesh(new THREE.PlaneGeometry(800, 800), P3.paperMaterial({ color: ground, map: far }));
  beyond.rotation.x = -Math.PI / 2; beyond.position.y = -0.02; beyond.receiveShadow = true;
  scene.add(sheet, beyond);
  return made;
}

// ---- the kit -------------------------------------------------------------------------------------------------------
export function createKit({ id, beats = {} }) {
  if (!PAPER) throw new Error("papercraft: initPaper(renderer) must run before createKit");
  const group = new THREE.Group();
  group.name = "papercraft-vignette-" + id;
  const pieces = [];
  const own = () => worldPieces || pieces;
  const kit = {
    THREE, P2, P3, PALETTE, BG, W, H, id, group, pieces, focus: new THREE.Vector3(), worldRef: null,
    smootherstep, rng: P2.rng, particles, DROP, CURL,
    sway: (t, x, z, amp = 1.5) => windSway(t, x, z, { amp, heroHeight: 3.6 }),
    beat(name) {
      if (!(name in beats)) throw new Error("papercraft: vignette " + id + " has no beat " + JSON.stringify(name));
      return beats[name];
    },
    async world(key, factory) {
      if (!WORLDS.has(key)) {
        worldPieces = [];
        const list = worldPieces;
        try {
          const made = await factory(kit);
          const world = made && made.isScene ? { scene: made } : made;
          if (!world || !world.scene || !world.scene.isScene) throw new Error("papercraft: world " + key + " must return a Scene or { scene }");
          WORLDS.set(key, Object.assign(world, { key, pieces: list }));
        } finally { worldPieces = null; worldScene = null; }
      }
      kit.worldRef = WORLDS.get(key);
      return kit.worldRef;
    },
    stage({ bounds = { x0: -48, x1: 48, z0: -60, z1: 36 }, ground = PALETTE.ground || "#d9d2c2", print = null, ppu = 18,
            target = [0, 0, -8], keyDir = [-0.8, 0.95, 0.55], lens = {} } = {}) {
      const scene = new THREE.Scene();
      scene.background = new THREE.Color(ground);
      const lights = P3.paperLights(scene, { key: BG.key || "#ffdcb2", keyIntensity: 3.0, keyDir, fill: BG.fill || "#f2dcc2", fillIntensity: 0.8,
        fillDir: [0.45, 0.5, 1.0], sky: BG.sky || "#fff0da", ground: P2.shade(ground, -0.25), skyIntensity: 0.42,
        target: new THREE.Vector3(...target), ...SHADOW });
      if (!SOFT) SOFT = P3.enableSoftShadows(lights.key, { softness: 0.26, maxPenumbra: 1.4 }) || true;
      const path = printGround(scene, { bounds, ground, print, ppu });
      scene.userData.lens = lens;
      if (worldPieces) worldScene = scene;
      return { scene, lights, path };
    },
    card(pts, paint, opts = {}) {
      return P3.makeCard(pts, { paint, paper: PAPER, seed: SEED++, thickness: 0.08, edgeWidth: 0.06, pxPerUnit: 40, ...opts });
    },
    cross(pts, paint, opts = {}) {
      return P3.crossCard(pts, { paint, paper: PAPER, seed: SEED++, thickness: 0.08, edgeWidth: 0.06, pxPerUnit: 40, ...opts });
    },
    piece(node, opts = {}) {
      const h = makePiece(node, own(), opts);
      if (!worldPieces) group.add(h.group);
      else if (worldScene) worldScene.add(h.group);
      else throw new Error("papercraft: call kit.stage() in the world factory before its first piece");
      return h;
    },
    pop(pts, paint, { cross = false, scale = 1, card = {}, ...place } = {}) {
      const node = cross ? kit.cross(pts, paint, { ...(cross === true ? {} : cross), ...card }) : kit.card(pts, paint, card);
      node.scale.setScalar(scale);
      return kit.piece(node, place);
    },
    // parallel cards, back to front: rows [{ pts, paint, d, dx }] with d toward the camera; hills, banks, drifts
    layers(x, z, rows, opts = {}) {
      return rows.map(row => kit.pop(row.pts, row.paint, { ...opts, x: x + (row.dx || 0), z: z + (row.d || 0), yaw: opts.yaw ?? 0 }));
    },
    camera(view = {}) {
      const camera = new THREE.PerspectiveCamera(28, W / H, 0.5, 400);
      kit.setView(camera, view);
      return camera;
    },
    setView(camera, view) {
      applyView(camera, view);
      kit.focus.set(...(view.focus || view.target || [0, 0, 0]));
    },
    blendView,
    glide(camera, t, { from, to, start = 0, dur = 1.2 }) {
      const x = smootherstep(0, 1, (t - start) / Math.max(dur, 1e-3));
      kit.setView(camera, blendView(from, to, x));
      return x;
    },
  };
  return kit;
}

// ---- the stage's choreography: every hinge as a function of time ---------------------------------------------------
// Windows in seconds from the vignette start, for its transition of dur seconds.
export function windows(tr) {
  const D = tr.dur || 0;
  if (tr.kind === "open") return { rise: [0.1, Math.max(0.1, D - 0.3)] };
  if (tr.kind === "glide") return { fall: [0, 0.2 * D], rise: [0.5 * D, Math.max(0.5 * D, D - 0.25)] };
  if (tr.kind === "fold") {
    const swap = 0.2 * D + LAND;   // the old pieces lie flat: the frame may change world or camera
    return { fall: [0, 0.2 * D], swap, rise: [swap, Math.max(swap, D - 0.25)] };
  }
  return {};
}

function spread(list, [w0, w1], start, kind) {
  if (!list.length) return;
  const zs = list.map(h => h.z), lo = Math.min(...zs), hi = Math.max(...zs), span = hi - lo || 1;
  for (const h of list) {
    // rise: the nearest piece first, a wave running back; fold: the farthest first, so near cards land on top
    const frac = kind === "up" ? (hi - h.z) / span : (h.z - lo) / span;
    h.events.push({ t: start + w0 + (w1 - w0) * frac + h.jit, up: kind === "up" });
  }
}

// V: the vignette rows from build.py; slots[k]: { kit, world, scene }. Fills each piece's events.
export function schedule(V, slots) {
  const vis = slots.map(s => new Set([...(s.world ? s.world.pieces : []), ...s.kit.pieces]));
  V.forEach((v, k) => {
    const tr = v.in, w = windows(tr);
    if (k && tr.kind === "glide" && slots[k - 1].scene !== slots[k].scene) {
      throw new Error("papercraft: vignette " + v.id + " glides from another world; use fold or cut");
    }
    const before = k ? vis[k - 1] : new Set();
    const entering = [...vis[k]].filter(h => !before.has(h));
    const leaving = [...before].filter(h => !vis[k].has(h));
    const down = h => h.events.length && !h.events[h.events.length - 1].up;
    const autoFall = leaving.filter(h => !down(h));
    if (w.fall) spread(autoFall, w.fall, v.t, "down");
    else autoFall.forEach(h => h.events.push({ t: v.t, up: false }));
    const timed = entering.filter(h => h.at != null), auto = entering.filter(h => h.at == null);
    timed.forEach(h => h.events.push({ t: v.t + h.at, up: true }));
    if (w.rise) spread(auto, w.rise, v.t, "up");
    else auto.forEach(h => h.events.push({ t: v.t - 10, up: true }));   // a cut shows them standing
    entering.filter(h => h.fall != null).forEach(h => h.events.push({ t: v.t + h.fall, up: false }));
  });
  for (const set of vis) for (const h of set) h.events.sort((a, b) => a.t - b.t);
  return vis;
}

export function pAt(h, time) {
  let e = null;
  for (const x of h.events) { if (x.t <= time) e = x; else break; }
  if (!e) return 0;
  return flapAt(time - e.t, h.size, e.up);
}
