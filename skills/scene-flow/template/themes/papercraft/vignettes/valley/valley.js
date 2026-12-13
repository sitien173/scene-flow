// The shared world of the sample: a paper valley. A river runs from the mountains at the back to the front of the
// page, a stream joins it from the left, trees and bushes stand along the banks, two cottages sit in the fields.
// Every piece is a printed card on a hinge; the stage raises them all on the opening and keeps them standing.
// Pieces only one vignette shows (the sun, the clouds, rain) are made in that vignette's build(kit) with makers below.

// views, authored for 16:9 (the kit keeps the lens on the short side of a tall frame)
export const VIEWS = {
  wide: { target: [0, 0, -12], pitch: 50, dist: 74, fov: 28 },
  wideIn: { target: [0, 0, -14], pitch: 48, dist: 66, fov: 28 },
  river: { target: [2, 0, -10], pitch: 44, dist: 46, fov: 28, focus: [2, 1, -8] },
  peaks: { target: [-4, 5, -40], pitch: 36, dist: 60, fov: 28, focus: [-4, 6, -42] },
  storm: { target: [-4, 3, -34], pitch: 40, dist: 54, fov: 28, focus: [-4, 4, -36] },
  stream: { target: [-12, 0, -30], pitch: 46, dist: 40, fov: 28, focus: [-12, 1, -30] },
  mouth: { target: [0, 0, -4], pitch: 46, dist: 44, fov: 28, focus: [0, 1, -4] },
};

export const RIVER = [[2, -62], [-3, -46], [3, -32], [-2, -18], [4, -6], [0, 8], [5, 22], [2, 40]];
const STREAM = [[-30, -50], [-22, -42], [-14, -36], [-6, -33], [-1, -32]];

// a cloud or a sun on a paper stick, as P2.shape.radial with a stalk
export function stickPiece(kit, seed, { rx, ry, cy, lobes = 7, depth = 0.18, spiky = false }) {
  const { P2 } = kit;
  const outline = P2.shape.radial(P2.rng(seed), { cx: 0, cy, rx, ry, lobes, depth, spiky, stalk: { w: 0.34, base: 0 } });
  const head = P2.shape.radial(P2.rng(seed), { cx: 0, cy, rx, ry, lobes, depth, spiky });
  return { outline, head, box: P2.bbox(head) };
}

export function sunCard(kit, seed = 41) {
  const C = kit.PALETTE, { P2 } = kit;
  const s = stickPiece(kit, seed, { rx: 2.6, ry: 2.6, cy: 7.5, lobes: 14, depth: 0.24, spiky: true });
  const disc = P2.shape.ngon(40, 1.75).map(([x, y]) => [x, y + 7.5]);
  return [s.outline, P => {
    P.fill(C.trunk);
    P.layer(s.head, C["sun-ray"], { rim: 0.6 });
    P.layer(disc, C.sun, { rim: 0.4 });
    P.marks("dot", { color: C["sun-ray"], alpha: 0.6, size: 0.08, density: 0.5, region: P2.bbox(disc) });
  }];
}

export function cloudCard(kit, seed, { dark = false, rx = 3.6, ry = 1.9, cy = 10 } = {}) {
  const C = kit.PALETTE, { P2 } = kit;
  const s = stickPiece(kit, seed, { rx, ry, cy, lobes: 6, depth: 0.22 });
  const inner = P2.shape.radial(P2.rng(seed + 5), { cx: -rx * 0.15, cy: cy + ry * 0.12, rx: rx * 0.62, ry: ry * 0.55, lobes: 5, depth: 0.2 });
  const base = dark ? C["cloud-dark"] : C.cloud;
  return [s.outline, P => {
    P.fill(C.trunk);
    P.layer(s.head, base, { rim: 0.8 });
    P.layer(inner, P2.shade(base, dark ? -0.12 : 0.04), { rim: 0.3 });
    P.marks("scallop", { color: P2.shade(base, -0.2), alpha: 0.45, size: 0.18, width: 2, region: s.box });
  }];
}

function roundTree(kit, seed, h) {
  const C = kit.PALETTE, { P2 } = kit;
  const rx = h * 0.34, ry = h * 0.3, cy = h * 0.64;
  const outline = P2.shape.radial(P2.rng(seed), { cx: 0, cy, rx, ry, lobes: 7, depth: 0.16, stalk: { w: h * 0.12, base: 0 } });
  const crown = P2.shape.radial(P2.rng(seed), { cx: 0, cy, rx, ry, lobes: 7, depth: 0.16 });
  const top = P2.shape.radial(P2.rng(seed + 3), { cx: -rx * 0.18, cy: cy + ry * 0.2, rx: rx * 0.58, ry: ry * 0.5, lobes: 6, depth: 0.16 });
  return [outline, P => {
    P.fill(C.trunk);
    P.layer(crown, C.leaf, { rim: 0.6 });
    P.layer(top, P2.shade(C.leaf, 0.14));
    P.marks("leaf", { color: C["leaf-accent"], alpha: 0.85, size: 0.14, density: 0.7, region: P2.bbox(crown) });
  }];
}

function pineTree(kit, seed, h) {
  const C = kit.PALETTE, { P2 } = kit;
  const w = h * 0.42, tiers = [[0.16, 0.5, 1], [0.44, 0.72, 0.78], [0.68, 1, 0.55]];
  const outline = [[-0.07 * h, 0], [0.07 * h, 0], [0.07 * h, 0.16 * h]];
  for (const [y0, , k] of tiers) outline.push([w * k, y0 * h], [w * k * 0.35, (y0 + 0.2) * h]);
  outline.push([0, h]);
  for (const [y0, , k] of [...tiers].reverse()) outline.push([-w * k * 0.35, (y0 + 0.2) * h], [-w * k, y0 * h]);
  outline.push([-0.07 * h, 0.16 * h]);
  return [outline, P => {
    P.fill(C.trunk);
    tiers.forEach(([y0, y1, k], i) => {
      const tier = [[-w * k, y0 * h], [w * k, y0 * h], [0, Math.min(h, (y1 + 0.06) * h)]];
      P.layer(tier, P2.shade(C.hill, -0.08 + i * 0.07), { rim: 0.5 });
    });
    P.marks("scallop", { color: P2.shade(C.hill, -0.25), alpha: 0.5, size: 0.08, width: 1.6, region: { x0: -w, y0: 0.16 * h, x1: w, y1: h } });
  }];
}

function mountains(kit, seed, { w, h, peaks, color, snow }) {
  const { P2 } = kit, r = P2.rng(seed);
  const pts = [[-w / 2, 0]], tops = [];
  for (let i = 0; i < peaks; i++) {
    const x0 = -w / 2 + (i / peaks) * w, x1 = -w / 2 + ((i + 1) / peaks) * w, px = x0 + (x1 - x0) * (0.35 + r() * 0.3), py = h * (0.65 + r() * 0.35);
    pts.push([x0 + (x1 - x0) * 0.12, h * (0.3 + r() * 0.15)], [px, py]);
    tops.push([px, py]);
  }
  pts.push([w / 2, h * 0.3], [w / 2, 0]);
  return [pts, P => {
    P.fill(color);
    P.marks("hatch", { color: P2.shade(color, -0.18), alpha: 0.35, size: 0.04, width: 2, angle: 0.5 });
    if (snow) P.layer(g => {
      for (const [px, py] of tops) { const s = h * 0.2; g.beginPath(); g.moveTo(px, py + 0.1); g.lineTo(px + s * 0.8, py - s); g.lineTo(px + s * 0.2, py - s * 0.75); g.lineTo(px - s * 0.3, py - s * 1.05); g.lineTo(px - s * 0.8, py - s); g.closePath(); g.fill(); }
    }, snow, { rim: 0.6 });
  }];
}

function cottage(kit, { w = 3, h = 2.2 }) {
  const C = kit.PALETTE, { P2 } = kit, roof = h * 0.55;
  const pts = [[-w / 2, 0], [w / 2, 0], [w / 2, h], [0, h + roof], [-w / 2, h]];
  return [pts, P => {
    P.fill(C.wall);
    P.layer([[-w / 2 - 0.2, h - 0.15], [w / 2 + 0.2, h - 0.15], [0, h + roof + 0.05]], C.roof, { rim: 0.6 });
    P.marks("scallop", { color: P2.shade(C.roof, -0.25), alpha: 0.5, size: 0.12, width: 1.6, region: { x0: -w / 2, y0: h, x1: w / 2, y1: h + roof } });
    P.layer(P2.shape.roundedRect(w * 0.26, h * 0.55, 0.12).map(([x, y]) => [x - w * 0.18, y]), C.trunk);
    P.layer(P2.shape.rect(w * 0.24, h * 0.3).map(([x, y]) => [x + w * 0.22, y + h * 0.45]), C.water, { shade: 0.5 });
  }];
}

// world factory: every piece made here stands for the whole film
export function valleyWorld(kit) {
  const C = kit.PALETTE, { P2 } = kit;
  const fields = [[[8, -22], [24, -24], [26, -10], [10, -8]], [[-24, -6], [-9, -8], [-8, 6], [-22, 8]], [[10, 10], [26, 8], [28, 24], [11, 26]]];
  const { scene, path } = kit.stage({
    ground: C.ground,
    target: [0, 0, -14],
    print(t) {
      t.washes([C.grass, C["hill-far"], C.ground]);
      fields.forEach((f, i) => t.torn(f, P2.mix(i % 2 ? C.leaf : C["leaf-accent"], C.ground, i % 2 ? 0.35 : 0.45), "rgba(255,248,230,0.45)"));
      t.ribbon(STREAM, u => 0.5 + u * 0.4, C.water);
      const line = t.ribbon(RIVER, u => 1.4 + u * 1.8, C.water);
      t.ribbon(RIVER, u => 0.5 + u * 0.9, C["water-deep"], "rgba(255,255,255,0)");
      return line;
    },
  });
  // the mountains: nested sails, the far row tallest and palest, cut by nothing (their tops are the point)
  const far = mountains(kit, 3, { w: 96, h: 17, peaks: 5, color: C["hill-far"], snow: C.snow });
  const mid = mountains(kit, 4, { w: 84, h: 11, peaks: 6, color: P2.mix(C.hill, C["hill-far"], 0.4), snow: null });
  kit.pop(far[0], far[1], { x: 0, z: -54, yaw: 0, card: { pxPerUnit: 20 } });
  kit.pop(mid[0], mid[1], { x: -4, z: -48, yaw: 0, card: { pxPerUnit: 22 } });
  const hill = kit.P2.shape.hill(P2.rng(9), { w: 70, h: 5, bumps: 3 });
  kit.pop(hill, P => { P.fill(C.hill); P.marks("dab", { color: C.leaf, alpha: 0.5, size: 0.06, density: 0.5 }); }, { x: 6, z: -40, yaw: 0, card: { pxPerUnit: 24 } });
  // trees and bushes along the banks, kept off the water with the river's distance function
  const r = P2.rng(21);
  let trees = 0, bushes = 0;
  for (let i = 0; i < 260 && (trees < 26 || bushes < 14); i++) {
    const x = (r() - 0.5) * 56, z = -38 + r() * 66, d = path.dist(x, z);
    if (d < 3.2 || d > 14) continue;
    if (trees < 26 && r() < 0.65) {
      const h = 3.4 + r() * 2.2, [pts, paint] = (r() < 0.5 ? roundTree : pineTree)(kit, 100 + i, h);
      kit.pop(pts, paint, { x, z, cross: true, sway: 1.2 });
      trees++;
    } else if (bushes < 14) {
      const pts = P2.shape.mound(P2.rng(200 + i), { w: 2 + r() * 1.4, h: 1 + r() * 0.5, lobes: 6 });
      kit.pop(pts, P => { P.fill(P2.shade(C.leaf, 0.08)); P.marks("leaf", { color: C["leaf-accent"], alpha: 0.8, size: 0.16, density: 0.6 }); }, { x, z });
      bushes++;
    }
  }
  for (const [x, z] of [[-9, -24], [12, -30], [-6, 14]]) {
    const pts = P2.shape.mound(P2.rng(300 + x), { w: 2.2, h: 1.2, lobes: 4, depth: 0.1 });
    kit.pop(pts, P => { P.fill(C.rock); P.marks("hatch", { color: P2.shade(C.rock, -0.25), alpha: 0.4, size: 0.1, width: 1.4 }); }, { x, z });
  }
  for (const [x, z] of [[14, 2], [-13, 12]]) {
    const [pts, paint] = cottage(kit, {});
    kit.pop(pts, paint, { x, z, yaw: x > 0 ? -12 : 10 });
  }
  return { scene, path };
}
