// The toon3d look: flat toon materials, ink outlines of constant screen width, lilac shadows, a paper ground, and the
// day, dusk and night light presets. Colors come from the project's look.json through src/manifest.json (manifest.look).
import {createContext, useEffect, useMemo} from 'react';
import * as THREE from 'three';
import {mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js';
import {manifest} from '../../lib/manifest';
import {rand} from './motion';

type Section = Record<string, string | number | boolean | null>;
const SAVED = manifest.look as {palette?: Section; background?: Section};
const W = manifest.width;
const H = manifest.height;

const DEFAULT_PALETTE = {
  paper: '#D8D8C8',
  ground: '#D6D2C7',
  grass: '#9BD06B',
  wall: '#EFC7AD',
  shade: '#9F88A5',
  ink: '#18191E',
  outline: '#1C1C20',
  accent: '#DD3428',
  highlight: '#FCD53E',
  good: '#2D884E',
  card: '#E6E6E1',
  pill: '#FAFCFB',
};
const DEFAULT_BACKGROUND = {sky: '#E0E8E2', 'sky-dusk': '#D7C4BC', 'sky-night': '#33426F', window: '#FBFCB6'};

export const LOOK = {
  palette: {...DEFAULT_PALETTE, ...SAVED.palette} as Record<string, string>,
  background: {...DEFAULT_BACKGROUND, ...SAVED.background} as Record<string, string>,
};

/** The colors a vignette may use: the palette roles of look.json plus the scene colors measured on the reference frames. */
export const PALETTE = {
  ...LOOK.palette,
  sky: LOOK.background.sky,
  window: LOOK.background.window,
  tree: '#98C868',
  treeDark: '#58A848',
  stone: '#888898',
  peach: '#E8C8A8',
  pink: '#F8C8B8',
  panel: '#4868C8',
  road: '#40496E',
  white: '#FFFFFF',
  glass: '#A9C7DA',
  dusk: '#FAEDB1',
} as unknown as Record<string, string> & {
  wall: string;
  ground: string;
  grass: string;
  shade: string;
  outline: string;
  highlight: string;
  accent: string;
  good: string;
  sky: string;
  window: string;
  tree: string;
  treeDark: string;
  stone: string;
  peach: string;
  pink: string;
  white: string;
  glass: string;
  dusk: string;
};

export type Preset = {tint: string; sky: string; window: string | null};

/**
 * Light presets. tint multiplies every light in sRGB terms: dusk and night are the measured wall and grass ratios.
 * window is the flat emissive color of windows and string lights, null when they are off.
 */
export const PRESETS: Record<string, Preset> = {
  day: {tint: '#FFFFFF', sky: LOOK.background.sky, window: null},
  dusk: {tint: '#CACFE3', sky: LOOK.background['sky-dusk'], window: PALETTE.dusk},
  night: {tint: '#7E8DBD', sky: LOOK.background['sky-night'], window: LOOK.background.window},
};

export function canvasTexture(
  width: number,
  height: number,
  draw: (g: CanvasRenderingContext2D, w: number, h: number) => void,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const g = canvas.getContext('2d');
  if (!g) {
    throw new Error('toon3d: a 2D canvas is not available');
  }
  draw(g, width, height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

// Three flat bands on the sun term: shade, mid, lit. The shade band shows only the lilac ambient.
const BANDS = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255, 140, 140, 140, 255, 255, 255, 255, 255]), 3, 1);
BANDS.minFilter = THREE.NearestFilter;
BANDS.magFilter = THREE.NearestFilter;
BANDS.needsUpdate = true;
BANDS.userData.shared = true;

/** Flat shading, for the faceted low-poly models. MeshToonMaterial takes it in its shader although the type omits it. */
export function flatShade<M extends THREE.Material>(material: M): M {
  (material as unknown as {flatShading: boolean}).flatShading = true;
  return material;
}

/** A matte toon material: flat color, no shine, no metal. */
export function toon(color: string = PALETTE.wall, {map = null, emissive = null}: {map?: THREE.Texture | null; emissive?: string | null} = {}): THREE.MeshToonMaterial {
  const material = new THREE.MeshToonMaterial({color, map, gradientMap: BANDS});
  if (emissive) {
    material.emissive = new THREE.Color(emissive);
  }
  return material;
}

// The materials that applyLight drives. A material leaves the set when it is disposed.
const WINDOWS = new Set<THREE.MeshBasicMaterial>();
const SKIES = new Set<THREE.MeshBasicMaterial>();
type WindowData = {day: THREE.Color; lit: THREE.Color | null};

/** Windows and string lights: flat color by day, flat emissive light at dusk and night (no halo). applyLight drives them. */
export function windowMaterial(day: string = PALETTE.glass, lit: string | null = null): THREE.MeshBasicMaterial {
  const material = new THREE.MeshBasicMaterial({color: day});
  material.userData.toonWindow = {day: new THREE.Color(day), lit: lit ? new THREE.Color(lit) : null} satisfies WindowData;
  WINDOWS.add(material);
  material.addEventListener('dispose', () => WINDOWS.delete(material));
  return material;
}

/** Sky domes (setting.tsx): a vertex-colored gradient whose color applyLight sets to the preset sky every frame. */
export function skyMaterial(map: THREE.Texture | null = null): THREE.MeshBasicMaterial {
  const material = new THREE.MeshBasicMaterial({vertexColors: true, map, side: THREE.BackSide, depthWrite: false, fog: false});
  SKIES.add(material);
  material.addEventListener('dispose', () => SKIES.delete(material));
  return material;
}

// Ink: an inverted hull pushed out along smoothed normals in screen space, so the line is the same width in pixels at
// any distance. width is in output pixels (the reference measures 2-3 px).
const INK_GEOMETRY = new WeakMap<THREE.BufferGeometry, THREE.BufferGeometry>();
const INK_MATERIALS = new Map<string, THREE.MeshBasicMaterial>();
const INK_SHARED = new Set<THREE.Material>();

function inkMaterial(width: number, color: string, onTop: boolean): THREE.MeshBasicMaterial {
  const key = `${width}${color}${onTop}`;
  const found = INK_MATERIALS.get(key);
  if (found) {
    return found;
  }
  const material = new THREE.MeshBasicMaterial({color, side: THREE.BackSide, depthTest: !onTop, depthWrite: !onTop, transparent: onTop});
  material.onBeforeCompile = (shader) => {
    shader.uniforms.inkWidth = {value: width};
    shader.uniforms.inkRes = {value: new THREE.Vector2(W, H)};
    shader.vertexShader =
      'uniform float inkWidth;\nuniform vec2 inkRes;\nattribute vec3 inkNormal;\n' +
      shader.vertexShader.replace(
        '#include <project_vertex>',
        `#include <project_vertex>
      vec3 inkN = normalize(normalMatrix * inkNormal);
      vec2 inkDir = (projectionMatrix * vec4(inkN, 0.0)).xy * inkRes;
      float inkLen = length(inkDir);
      if (inkLen > 1e-6) gl_Position.xy += inkDir / inkLen * inkWidth * 2.0 / inkRes * gl_Position.w;`,
      );
  };
  material.customProgramCacheKey = () => `toon3d-ink-${width}-${onTop}`;
  INK_MATERIALS.set(key, material);
  INK_SHARED.add(material);
  return material;
}

function inkGeometry(mesh: THREE.Mesh): THREE.BufferGeometry {
  const source = mesh.geometry;
  const found = INK_GEOMETRY.get(source);
  if (found) {
    return found;
  }
  let geometry: THREE.BufferGeometry;
  if ((mesh as THREE.SkinnedMesh).isSkinnedMesh) {
    geometry = source.clone();
    if (!geometry.attributes.normal) {
      geometry.computeVertexNormals();
    }
    geometry.setAttribute('inkNormal', geometry.attributes.normal);
  } else {
    const bare = new THREE.BufferGeometry();
    bare.setAttribute('position', source.attributes.position);
    if (source.index) {
      bare.setIndex(source.index);
    }
    geometry = mergeVertices(bare, 1e-4);
    geometry.computeVertexNormals();
    geometry.setAttribute('inkNormal', geometry.attributes.normal);
  }
  INK_GEOMETRY.set(source, geometry);
  return geometry;
}

export type InkOptions = {width?: number; color?: string; shadows?: boolean; onTop?: boolean};

/** Outlines every mesh under object and lets it cast and take shadows. Skips meshes with userData.noInk. */
export function ink(object: THREE.Object3D, {width = 2.5, color = PALETTE.outline, shadows = true, onTop = false}: InkOptions = {}): THREE.Object3D {
  const meshes: THREE.Mesh[] = [];
  object.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (mesh.isMesh && !mesh.userData.toonInk && !mesh.userData.noInk) {
      meshes.push(mesh);
    }
  });
  for (const mesh of meshes) {
    if (shadows) {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
    }
    const geometry = inkGeometry(mesh);
    const material = inkMaterial(width, color, onTop);
    const skinned = mesh as THREE.SkinnedMesh;
    const hull: THREE.Mesh = skinned.isSkinnedMesh ? new THREE.SkinnedMesh(geometry, material) : new THREE.Mesh(geometry, material);
    if (skinned.isSkinnedMesh) {
      (hull as THREE.SkinnedMesh).bind(skinned.skeleton, skinned.bindMatrix);
    }
    hull.userData.toonInk = true;
    hull.castShadow = false;
    hull.receiveShadow = false;
    hull.raycast = () => undefined;
    if (onTop) {
      hull.renderOrder = mesh.renderOrder - 1;
    }
    mesh.add(hull);
  }
  return object;
}

// Paper: low-frequency mottling only, no per-pixel grain. Seeded, so every build draws the same pixels.
let PAPER: THREE.CanvasTexture | null = null;
export function paperTexture(repeat = 10): THREE.Texture {
  PAPER ??= canvasTexture(512, 512, (g, w, h) => {
    g.fillStyle = '#FFFFFF';
    g.fillRect(0, 0, w, h);
    const next = rand(23);
    for (let i = 0; i < 90; i++) {
      const x = next() * w;
      const y = next() * h;
      const r = 40 + next() * 90;
      const dark = next() < 0.6;
      for (const [dx, dy] of [[0, 0], [w, 0], [-w, 0], [0, h], [0, -h]]) {
        const grad = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r);
        grad.addColorStop(0, dark ? 'rgba(150,140,125,0.10)' : 'rgba(255,255,255,0.35)');
        grad.addColorStop(1, 'rgba(150,140,125,0)');
        g.fillStyle = grad;
        g.fillRect(x + dx - r, y + dy - r, 2 * r, 2 * r);
      }
    }
  });
  const map = PAPER.clone();
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(repeat, repeat);
  map.needsUpdate = true;
  return map;
}

export type LightRig = {group: THREE.Group; ambient: THREE.AmbientLight; sun: THREE.DirectionalLight};

/**
 * The light rig: lilac ambient (the shade color over the ground color, so shadows read the shade color on the ground)
 * and a sun from the upper left whose color is the rest, so a lit face shows its own color. Shadows fall down-right.
 */
export function lightRig({shadow = 12, direction = [-6, 10, 5]}: {shadow?: number; direction?: number[]} = {}): LightRig {
  const shade = new THREE.Color(PALETTE.shade);
  const ground = new THREE.Color(PALETTE.ground);
  const ratio = new THREE.Color(shade.r / ground.r, shade.g / ground.g, shade.b / ground.b);
  const group = new THREE.Group();
  group.name = 'toon3d-light';
  const ambient = new THREE.AmbientLight(ratio, Math.PI);
  const sun = new THREE.DirectionalLight(new THREE.Color(1 - ratio.r, 1 - ratio.g, 1 - ratio.b), Math.PI);
  sun.position.set(direction[0], direction[1], direction[2]).normalize().multiplyScalar(30);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.02;
  sun.shadow.radius = 3;
  Object.assign(sun.shadow.camera, {left: -shadow, right: shadow, top: shadow, bottom: -shadow, near: 1, far: 80});
  group.add(ambient, sun, sun.target);
  group.userData.base = {ambient: ratio.clone(), sun: sun.color.clone()};
  return {group, ambient, sun};
}

export type LightState = {tint: THREE.Color; sky: THREE.Color; window: THREE.Color; windowOn: number; dim: number};

/** The light state of the frame, which the stage of a world applies after every commit. */
export const LightContext = createContext<LightState | null>(null);

/** Applies a light state to the rig of a world, its background, and the sky and window materials. */
export function applyLight(rig: LightRig | null, background: THREE.Color | null, state: LightState): void {
  const scale = state.tint.clone().multiplyScalar(state.dim);
  if (rig) {
    const base = rig.group.userData.base as {ambient: THREE.Color; sun: THREE.Color};
    rig.ambient.color.copy(base.ambient).multiply(scale);
    rig.sun.color.copy(base.sun).multiply(scale);
  }
  if (background) {
    background.copy(state.sky).multiplyScalar(state.dim);
  }
  for (const material of SKIES) {
    material.color.copy(state.sky).multiplyScalar(state.dim);
  }
  for (const material of WINDOWS) {
    const w = material.userData.toonWindow as WindowData;
    const lit = w.lit ?? state.window;
    material.color.copy(w.day).multiply(scale);
    if (lit) {
      material.color.lerp(lit, state.windowOn);
    }
  }
}

/** Frees the geometry, materials, and textures of an object tree. Shared textures stay. */
export function disposeTree(root: THREE.Object3D): void {
  root.traverse((object) => {
    const mesh = object as THREE.Mesh;
    // A light with a shadow owns a depth map render target that nothing else frees.
    (object as {shadow?: THREE.LightShadow}).shadow?.dispose();
    mesh.geometry?.dispose();
    if ((object as THREE.InstancedMesh).isInstancedMesh) {
      (object as THREE.InstancedMesh).dispose();
    }
    const materials = Array.isArray(mesh.material) ? mesh.material : mesh.material ? [mesh.material] : [];
    for (const material of materials) {
      // The ink materials are shared by every model, so no tree frees them.
      if (INK_SHARED.has(material)) {
        continue;
      }
      for (const value of Object.values(material)) {
        if (value instanceof THREE.Texture && !value.userData.shared) {
          value.dispose();
        }
      }
      material.dispose();
    }
  });
}

/** Builds a model once and frees its geometry, materials, and textures when the component unmounts. */
export function useModel<T extends {group: THREE.Object3D}>(make: () => T, deps: readonly unknown[]): T {
  // The caller lists the inputs of `make`.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const model = useMemo(make, deps);
  useEffect(() => () => disposeTree(model.group), [model]);
  return model;
}
