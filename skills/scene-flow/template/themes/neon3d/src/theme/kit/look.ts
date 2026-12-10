// The neon look: palette, foggy stage, toon gradient material with rim light, glow and halo.
// Colours come from the project's look.json through src/manifest.json (manifest.look).
import {useEffect, useLayoutEffect, useMemo} from 'react';
import {useThree} from '@react-three/fiber';
import * as THREE from 'three';
import {manifest} from '../../lib/manifest';

type Section = Record<string, string | number | boolean | null>;
const SAVED = manifest.look as {palette?: Section; background?: Section};

const DEFAULT_PALETTE = {
  primary: '#7C4DFF',
  secondary: '#FF3DCB',
  accent: '#3DE8FF',
  highlight: '#FFB23D',
  good: '#14E3B0',
  bad: '#FF4D6A',
  ink: '#F4F1FF',
  muted: '#D8CFF5',
  soft: '#CFC4F0',
};
const DEFAULT_BACKGROUND = {canvas: '#0B0820', fog: '#120A2A', sky: null, floor: null, grid: true, ground: true};

export const LOOK = {
  palette: {...DEFAULT_PALETTE, ...SAVED.palette} as Record<string, string>,
  background: {...DEFAULT_BACKGROUND, ...SAVED.background} as {
    canvas: string;
    fog: string;
    sky: string | null;
    floor: string | null;
    grid: boolean;
    ground: boolean;
  },
};

/** The colours a vignette may use: the palette roles, plus bg (the background canvas) and fog. */
export const PALETTE = {...LOOK.palette, bg: LOOK.background.canvas, fog: LOOK.background.fog} as Record<string, string> & {
  primary: string;
  secondary: string;
  accent: string;
  highlight: string;
  good: string;
  bad: string;
  ink: string;
  bg: string;
  fog: string;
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
    throw new Error('neon3d: a 2D canvas is not available');
  }
  draw(g, width, height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

let haloTexture: THREE.CanvasTexture | undefined;
function haloMap(): THREE.CanvasTexture {
  haloTexture ??= canvasTexture(256, 256, (g, w, h) => {
    const grad = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.35, 'rgba(255,255,255,0.45)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
  });
  haloTexture.userData.shared = true;
  return haloTexture;
}

export type StageOptions = {
  fog?: string;
  top?: string | null;
  bottom?: string;
  near?: number;
  far?: number;
  ground?: boolean;
  grid?: boolean;
};

/**
 * A scene with a vertical gradient sky, distance fog and a dark ground that takes colored halos instead of shadows.
 * Defaults come from the look's background; a vignette passes fog, top or bottom only to set its own mood.
 */
export function stage({
  fog = PALETTE.fog,
  top = LOOK.background.sky,
  bottom = PALETTE.bg,
  near = 10,
  far = 36,
  ground = LOOK.background.ground,
  grid: showGrid = LOOK.background.grid,
}: StageOptions = {}): THREE.Scene {
  const sky = top || '#' + new THREE.Color(fog).lerp(new THREE.Color(PALETTE.primary), 0.22).getHexString();
  const scene = new THREE.Scene();
  scene.background = canvasTexture(4, 256, (g, w, h) => {
    const grad = g.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, sky);
    grad.addColorStop(0.5, fog);
    grad.addColorStop(1, bottom);
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
  });
  scene.fog = new THREE.Fog(fog, near, far);
  if (ground) {
    // the floor fades out with distance, so no hard horizon line shows against the sky
    const fade = canvasTexture(256, 256, (g, w, h) => {
      const grad = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
      grad.addColorStop(0, '#fff');
      grad.addColorStop(0.45, '#fff');
      grad.addColorStop(1, '#000');
      g.fillStyle = grad;
      g.fillRect(0, 0, w, h);
    });
    fade.colorSpace = THREE.NoColorSpace;
    const floorColor = LOOK.background.floor
      ? new THREE.Color(LOOK.background.floor)
      : new THREE.Color(bottom).lerp(new THREE.Color(fog), 0.35);
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(30, 48),
      new THREE.MeshBasicMaterial({color: floorColor, alphaMap: fade, transparent: true, depthWrite: false}),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.002;
    scene.add(floor);
  }
  if (showGrid) {
    const grid = new THREE.GridHelper(24, 24, fog, fog);
    const material = grid.material as THREE.LineBasicMaterial;
    material.color.set(sky).multiplyScalar(0.55);
    material.transparent = true;
    material.opacity = 0.35;
    scene.add(grid);
  }
  return scene;
}

const VERTEX = /* glsl */ `
  #include <common>
  #include <fog_pars_vertex>
  uniform float uBottom;
  uniform float uTop;
  varying vec3 vNormalW;
  varying vec3 vViewW;
  varying float vHeight;
  void main() {
    vec4 localPosition = vec4(position, 1.0);
    vec3 localNormal = normal;
    #ifdef USE_INSTANCING
      localPosition = instanceMatrix * localPosition;
      localNormal = mat3(instanceMatrix) * localNormal;
    #endif
    vec4 worldPosition = modelMatrix * localPosition;
    vHeight = clamp((position.y - uBottom) / max(uTop - uBottom, 1e-3), 0.0, 1.0);
    vNormalW = normalize(mat3(modelMatrix) * localNormal);
    vViewW = cameraPosition - worldPosition.xyz;
    vec4 mvPosition = viewMatrix * worldPosition;
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }`;

const FRAGMENT = /* glsl */ `
  #include <common>
  #include <fog_pars_fragment>
  uniform vec3 uLow;
  uniform vec3 uHigh;
  uniform vec3 uRim;
  uniform vec3 uLight;
  uniform float uRimPower;
  uniform float uRimGain;
  uniform float uGlow;
  varying vec3 vNormalW;
  varying vec3 vViewW;
  varying float vHeight;
  void main() {
    vec3 n = normalize(vNormalW);
    vec3 v = normalize(vViewW);
    vec3 base = mix(uLow, uHigh, smoothstep(0.0, 1.0, vHeight));
    float lit = dot(n, normalize(uLight)) * 0.5 + 0.5;
    float toon = 0.5 + 0.5 * smoothstep(0.38, 0.62, lit);
    float rim = pow(1.0 - clamp(dot(n, v), 0.0, 1.0), uRimPower);
    gl_FragColor = vec4(base * toon * (1.0 + uGlow) + uRim * rim * uRimGain, 1.0);
    #include <fog_fragment>
  }`;

export type NeonOptions = {
  low?: string;
  high?: string;
  rim?: string;
  bottom?: number;
  top?: number;
  rimGain?: number;
  rimPower?: number;
  glow?: number;
};

/**
 * Toon gradient material: dark low color to bright high color over the geometry's own height range (bottom..top),
 * plus a hot rim that blooms. Works on instanced meshes.
 */
export function neon(
  color: string = PALETTE.primary,
  {low, high, rim, bottom = 0, top = 2, rimGain = 1.6, rimPower = 2.4, glow = 0}: NeonOptions = {},
): THREE.ShaderMaterial {
  const c = new THREE.Color(color);
  return new THREE.ShaderMaterial({
    fog: true,
    uniforms: THREE.UniformsUtils.merge([
      THREE.UniformsLib.fog,
      {
        uLow: {value: low ? new THREE.Color(low) : c.clone().multiplyScalar(0.18)},
        uHigh: {value: high ? new THREE.Color(high) : c.clone()},
        uRim: {value: new THREE.Color(rim || color).lerp(new THREE.Color('#ffffff'), 0.25)},
        uLight: {value: new THREE.Vector3(-0.4, 1, 0.6)},
        uRimPower: {value: rimPower},
        uRimGain: {value: rimGain},
        uGlow: {value: glow},
        uBottom: {value: bottom},
        uTop: {value: top},
      },
    ]),
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
  });
}

/** Emissive material. Intensity above 1 is what the bloom picks up. */
export function glow(
  color: string = PALETTE.accent,
  intensity = 2.2,
  {fog = true, opacity = 1}: {fog?: boolean; opacity?: number} = {},
): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({
    color: new THREE.Color(color).multiplyScalar(intensity),
    fog,
    transparent: opacity < 1,
    opacity,
  });
}

/** A soft additive light pool, flat on the ground by default. */
export function halo(color: string = PALETTE.primary, radius = 1.4, intensity = 1.2): THREE.Mesh {
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(radius * 2, radius * 2),
    new THREE.MeshBasicMaterial({
      map: haloMap(),
      color: new THREE.Color(color).multiplyScalar(intensity),
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    }),
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.01;
  return mesh;
}

/** Frees the geometry, materials, and textures of an object tree. The shared halo texture stays. */
export function disposeTree(root: THREE.Object3D): void {
  root.traverse((object) => {
    const mesh = object as THREE.Mesh;
    mesh.geometry?.dispose();
    if ((object as THREE.InstancedMesh).isInstancedMesh) {
      (object as THREE.InstancedMesh).dispose();
    }
    const materials = Array.isArray(mesh.material) ? mesh.material : mesh.material ? [mesh.material] : [];
    for (const material of materials) {
      for (const value of Object.values(material)) {
        if (value instanceof THREE.Texture && !value.userData.shared) {
          value.dispose();
        }
      }
      material.dispose();
    }
  });
}

/**
 * The stage of a vignette: gives the canvas scene its sky and fog, and returns the floor and grid to draw.
 * The sky and fog are removed again when the vignette unmounts.
 */
export function useStage(options: StageOptions = {}): THREE.Scene {
  const root = useThree((state) => state.scene);
  // The options are fixed per vignette, so the stage is built once.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const built = useMemo(() => stage(options), []);
  useLayoutEffect(() => {
    root.background = built.background;
    root.fog = built.fog;
    return () => {
      root.background = null;
      root.fog = null;
      (built.background as THREE.Texture | null)?.dispose();
      disposeTree(built);
    };
  }, [root, built]);
  return built;
}

/** Builds a model once and frees its geometry, materials, and textures when the component unmounts. */
export function useModel<T extends {group: THREE.Object3D}>(make: () => T, deps: readonly unknown[]): T {
  // The caller lists the inputs of `make`.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const model = useMemo(make, deps);
  useEffect(() => () => disposeTree(model.group), [model]);
  return model;
}
