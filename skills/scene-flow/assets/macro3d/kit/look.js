// The macro3d look: clean ray-traced-style CG with no outlines. Polished chrome, dark mirror glass, clear glass,
// matte white plastic, glossy porcelain and glowing accents under soft studio light; blue-grey gradient studio, a
// glossy tiled floor, a pale macro backdrop, and black space. Colours come from look.json (window.SF_LOOK).
import * as THREE from "three";

const SAVED = globalThis.SF_LOOK || {};
// Without SF_LOOK (Node tests), these defaults apply; they match template/themes/macro3d/look.json.
const DEFAULT_PALETTE = {
  beam: "#A390DA", "beam-hot": "#B6A3E5", "beam-deep": "#2D2455", green: "#8BC081", "green-soft": "#A6C9AC", scan: "#BAEEB9",
  ping: "#8E96CF", dot: "#95A7CA", "dot-hot": "#C8DAFC", panel: "#D2D6D7", metal: "#22252A", mirror: "#45444A",
  porcelain: "#F0F1EF", "label-panel": "#2C3343", keyword: "#D2A8DE", unit: "#DDC0E8", label: "#E1E5E9",
  counter: "#C1CFE8", leader: "#BDD2E1", ink: "#E1E5E9",
};
const DEFAULT_BACKGROUND = { top: "#3E4558", bottom: "#707A93", floor: "#808589", macro: "#BFC6BE", space: "#030303",
  "dark-top": "#000000", "dark-bottom": "#2B3242" };
export const LOOK = {
  palette: { ...DEFAULT_PALETTE, ...SAVED.palette },
  background: { ...DEFAULT_BACKGROUND, ...SAVED.background },
};
export const PALETTE = LOOK.palette;
export const BACKGROUND = LOOK.background;

export function canvasTexture(width, height, draw) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext("2d"), width, height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
const color = c => new THREE.Color(PALETTE[c] || c);

// Materials. Each takes a palette role or a #RRGGBB colour.
export const chrome = (c = "#FFFFFF", { roughness = 0.06 } = {}) =>
  new THREE.MeshStandardMaterial({ color: color(c), metalness: 1, roughness });
// a dark mirror face that turns bright where it catches the softboxes (the reference disc face)
export const mirror = (c = "mirror") =>
  new THREE.MeshPhysicalMaterial({ color: color(c), metalness: 0.9, roughness: 0.03, clearcoat: 1, clearcoatRoughness: 0.02 });
export const glass = (c = "#FFFFFF", { thickness = 0.6, roughness = 0.02 } = {}) =>
  new THREE.MeshPhysicalMaterial({ color: color(c), metalness: 0, roughness, transmission: 1, thickness, ior: 1.5,
    specularIntensity: 1, envMapIntensity: 1.2, transparent: true });
export const plastic = (c = "panel", { roughness = 0.42 } = {}) =>
  new THREE.MeshStandardMaterial({ color: color(c), metalness: 0, roughness });
export const metal = (c = "metal", { roughness = 0.35 } = {}) =>
  new THREE.MeshStandardMaterial({ color: color(c), metalness: 0.85, roughness });
export const porcelain = (c = "porcelain") =>
  new THREE.MeshPhysicalMaterial({ color: color(c), metalness: 0, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.08 });
// emissive accent; intensity above 1 reaches the bloom threshold
export const glow = (c = "green", intensity = 2.2, { opacity = 1 } = {}) =>
  new THREE.MeshStandardMaterial({ color: "#000000", emissive: color(c), emissiveIntensity: intensity, roughness: 1,
    transparent: opacity < 1, opacity, toneMapped: true });
// a translucent light volume, such as a beam or cone: additive, unlit, double sided
export const beamMaterial = (c = "beam", opacity = 0.45) =>
  new THREE.MeshBasicMaterial({ color: color(c), transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending });

// The studio environment every reflection shows: a soft grey room with two large softboxes above and one at the
// camera side, which paint the sharp white streaks on chrome. Built once by the stage with PMREM; no file loads.
export function studioRoom() {
  const scene = new THREE.Scene();
  const room = new THREE.Mesh(new THREE.BoxGeometry(40, 24, 40), new THREE.MeshBasicMaterial({
    side: THREE.BackSide, map: canvasTexture(4, 256, (g, w, h) => {
      const grad = g.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, "#2A2F3C");
      grad.addColorStop(0.5, BACKGROUND.bottom);
      grad.addColorStop(1, "#1B222C");
      g.fillStyle = grad;
      g.fillRect(0, 0, w, h);
    }) }));
  scene.add(room);
  const box = (w, h, pos, look, power) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 1, 1).multiplyScalar(power), side: THREE.DoubleSide }));
    m.position.set(...pos);
    m.lookAt(...look);
    scene.add(m);
  };
  box(14, 3, [0, 11, -2], [0, 0, 0], 7);     // top strip
  box(10, 6, [-12, 6, 10], [0, 0, 0], 4);    // key softbox, camera left
  box(4, 14, [16, 4, -6], [0, 0, 0], 2.5);   // rim strip, back right
  return scene;
}

// Vertical gradient background.
export function gradient(top, bottom, mid = null) {
  return canvasTexture(4, 512, (g, w, h) => {
    const grad = g.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, top);
    if (mid) grad.addColorStop(0.5, mid);
    grad.addColorStop(1, bottom);
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
  });
}

function tileTexture(repeat) {
  const t = canvasTexture(256, 256, (g, w, h) => {
    g.fillStyle = BACKGROUND.floor;
    g.fillRect(0, 0, w, h);
    g.strokeStyle = "rgba(40,44,52,0.55)";
    g.lineWidth = 3;
    g.strokeRect(0, 0, w, h);
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  t.anisotropy = 4;
  return t;
}

// Light rig: a hemisphere fill, a soft key from above and the camera side that casts the contact shadows, a cool rim.
export function lightRig({ shadow = true, size = 8 } = {}) {
  const rig = new THREE.Group();
  rig.add(new THREE.HemisphereLight("#DDE4F2", "#3A3F4C", 0.8));
  const key = new THREE.DirectionalLight("#FFFFFF", 2.2);
  key.position.set(-4, 10, 7);
  key.castShadow = shadow;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.radius = 6;
  key.shadow.bias = -0.0004;
  Object.assign(key.shadow.camera, { left: -size, right: size, top: size, bottom: -size, near: 0.5, far: 40 });
  rig.add(key);
  const rim = new THREE.DirectionalLight("#C9D6FF", 1.4);
  rim.position.set(6, 4, -8);
  rig.add(rim);
  return rig;
}

// A scene in one of the four settings:
//   studio  the empty blue-grey gradient void (open, close and hero shots), with a soft contact shadow only
//   floor   the wide shot: darker sky and a glossy tiled floor that reflects
//   macro   the pale flat backdrop of close-ups
//   space   black
export function stage(kind = "studio", { shadow = true, floorSize = 60, tiles = 30, size = 8 } = {}) {
  const scene = new THREE.Scene();
  const bg = BACKGROUND;
  if (kind === "studio") scene.background = gradient(bg.top, bg.bottom);
  else if (kind === "floor") scene.background = gradient(bg.top, bg.bottom, "#626C85");
  else if (kind === "macro") scene.background = gradient(bg.macro, "#A9B1A9");
  else scene.background = new THREE.Color(bg.space);
  scene.add(lightRig({ shadow, size }));
  if (kind === "floor") {
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(floorSize, floorSize),
      new THREE.MeshStandardMaterial({ map: tileTexture(tiles), metalness: 0.25, roughness: 0.18 }));
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    floor.name = "floor";
    scene.add(floor);
  } else if (kind === "studio" && shadow) {
    const catcher = new THREE.Mesh(new THREE.PlaneGeometry(floorSize, floorSize), new THREE.ShadowMaterial({ opacity: 0.28 }));
    catcher.rotation.x = -Math.PI / 2;
    catcher.receiveShadow = true;
    catcher.name = "shadow-catcher";
    scene.add(catcher);
  }
  return scene;
}

// Every mesh under object casts and receives shadows.
export function shade(object, { cast = true, receive = true } = {}) {
  object.traverse(o => { if (o.isMesh) { o.castShadow = cast; o.receiveShadow = receive; } });
  return object;
}
