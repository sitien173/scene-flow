// GLB loading for project models: one cached load per URL, clip-name checks, isolated copies for each caller, and
// seek-safe clip posing. A model loads behind delayRender(), so a render waits for it.
//
// Ownership rule: the cache owns the loaded GLTF, with its geometries, textures, and original materials. It never
// changes. Each caller gets its own copy of every scene: a new object graph, its own skeletons, its own cameras, and its
// own cloned materials for each mesh, skinned mesh, instanced mesh, points object, and line. The copies share the
// geometries, the textures, and the animation clips with the cache. A caller may change transforms, visibility, and
// material values of its copy. A caller must not change or dispose a geometry or a texture.
// disposeGlbClone() frees only what a copy owns: its materials, its skeleton bone textures, and its instance buffers.
import {use, useCallback, useEffect, useLayoutEffect, useMemo, useRef} from 'react';
import {continueRender, delayRender, staticFile} from 'remotion';
import * as THREE from 'three';
import {GLTFLoader, type GLTF} from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

const loader = new GLTFLoader();
const cache = new Map<string, Promise<GLTF>>();
const settled = new Map<string, GLTF>();
const held = new Set<string>();
const failed = new Map<string, string>();

const ABSOLUTE = /^(https?:|data:|blob:)/i;

/** The static base that Remotion sets in the browser, or undefined in node and in a plain page. */
function staticBase(): string | undefined {
  return (globalThis as {window?: {remotion_staticBase?: string}}).window?.remotion_staticBase;
}

/**
 * Absolute http(s), data, and blob URLs stay as they are. A URL that already starts with the static base stays as it
 * is, because staticFile() rejects it. A bare project path, such as "models/ship.glb", resolves through staticFile().
 */
export function resolveGlbUrl(url: string): string {
  const base = staticBase();
  if (ABSOLUTE.test(url) || (base && (url === base || url.startsWith(`${base}/`)))) {
    return url;
  }
  return staticFile(url);
}

/** One cached load per URL. A project asset path is relative to the Remotion public dir, such as "models/ship.glb". */
export function loadGlb(url: string): Promise<GLTF> {
  const resolved = resolveGlbUrl(url);
  let pending = cache.get(resolved);
  if (!pending) {
    pending = loader.loadAsync(resolved);
    cache.set(resolved, pending);
  }
  return pending;
}

/** Throws when clipName is not one of availableNames. The error names the model and the vignette. */
export function validateClip(modelName: string, clipName: string | undefined, vignetteId: string, availableNames: string[]): void {
  if (!clipName) {
    return;
  }
  if (!availableNames.includes(clipName)) {
    throw new Error(
      `vignette ${vignetteId} asks for unknown clip "${clipName}" in ${modelName} (has ${availableNames.join(', ') || 'no clips'})`,
    );
  }
}

/**
 * The loaded GLB for `url`, as a copy that belongs to the caller. The render waits for the load through delayRender().
 * A load error reaches the callers that still wait, with the model and the vignette in the message. Pass `clip` to check a clip name as
 * soon as the model is loaded.
 */
export function useGlb(url: string, vignette: string, clip?: string): GLTF {
  const key = resolveGlbUrl(url);
  let gltf = settled.get(key);
  if (!gltf) {
    const failure = failed.get(key);
    if (failure !== undefined) {
      throw new Error(`vignette ${vignette} could not load ${url}: ${failure}`);
    }
    const pending = loadGlb(url);
    if (!held.has(key)) {
      // One hold for each URL, closed once when the load settles. A failure does not cancel the render here. It reaches
      // only the callers that still wait, through use(pending) below, so a caller that unmounted never sees it.
      const handle = delayRender(`Loading ${url} for vignette ${vignette}`);
      held.add(key);
      pending.then(
        (loaded) => {
          settled.set(key, loaded);
          continueRender(handle);
        },
        (error: unknown) => {
          failed.set(key, String(error));
          continueRender(handle);
        },
      );
    }
    gltf = use(pending);
  }
  validateClip(url, clip, vignette, gltf.animations.map((a) => a.name));
  const source = gltf;
  const own = useMemo(() => isolateGlb(source), [source]);
  useEffect(() => () => disposeGlb(own), [own]);
  return own;
}

/** Pairs each object of a tree with the object at the same place in a clone of it. */
function pairObjects(source: THREE.Object3D, copy: THREE.Object3D, into: Map<THREE.Object3D, THREE.Object3D>): void {
  into.set(source, copy);
  source.children.forEach((child, i) => pairObjects(child, copy.children[i], into));
}

/**
 * A GLTF that the caller owns: a copy of every scene, `scene` pointing at the copy of the default scene, and cameras
 * taken from the copied scenes. The clips and the cache stay shared.
 */
export function isolateGlb(gltf: GLTF): GLTF {
  const pairs = new Map<THREE.Object3D, THREE.Object3D>();
  const scenes = gltf.scenes.map((source) => {
    const copy = cloneGlbScene(source);
    pairObjects(source, copy, pairs);
    return copy as THREE.Group;
  });
  const index = Math.max(0, gltf.scenes.indexOf(gltf.scene));
  const cameras = gltf.cameras.map((camera) => (pairs.get(camera) ?? camera.clone()) as THREE.Camera);
  return {...gltf, scene: scenes[index] ?? (cloneGlbScene(gltf.scene) as THREE.Group), scenes, cameras};
}

/** A copy of the default GLB scene that can sit beside other copies. Skinned meshes keep their own skeletons, and each renderable gets its own materials. */
export function cloneGlb(gltf: GLTF): THREE.Object3D {
  return cloneGlbScene(gltf.scene);
}

type Renderable = THREE.Object3D & {material: THREE.Material | THREE.Material[]};

function renderable(object: THREE.Object3D): object is Renderable {
  const kind = object as {isMesh?: boolean; isPoints?: boolean; isLine?: boolean};
  return Boolean(kind.isMesh || kind.isPoints || kind.isLine);
}

function cloneGlbScene(scene: THREE.Object3D): THREE.Object3D {
  const root = SkeletonUtils.clone(scene);
  root.traverse((object) => {
    if (!renderable(object)) {
      return;
    }
    object.material = Array.isArray(object.material) ? object.material.map((m) => m.clone()) : object.material.clone();
    object.userData.ownsMaterial = true;
  });
  return root;
}

/** Frees what cloneGlb made: materials, skeleton bone textures, and instance buffers. Geometries and textures belong to the cache and stay. */
export function disposeGlbClone(root: THREE.Object3D): void {
  root.traverse((object) => {
    if (!object.userData.ownsMaterial || !renderable(object)) {
      return;
    }
    for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
      material.dispose();
    }
    (object as THREE.SkinnedMesh).skeleton?.dispose();
    if ((object as THREE.InstancedMesh).isInstancedMesh) {
      (object as THREE.InstancedMesh).dispose();
    }
  });
}

/** Frees every scene of a copy that isolateGlb made. */
export function disposeGlb(gltf: GLTF): void {
  gltf.scenes.forEach(disposeGlbClone);
}

/** Poses root with a named clip at a time. pose(t) sets the clip time, never a time delta, so seeks in any order match. */
export function clipPose(
  root: THREE.Object3D,
  gltf: GLTF,
  clipName: string,
  {speed = 1, phase = 0, loop = true}: {speed?: number; phase?: number; loop?: boolean} = {},
): {mixer: THREE.AnimationMixer; clip: THREE.AnimationClip; pose: (t: number) => void} {
  const clip = THREE.AnimationClip.findByName(gltf.animations, clipName);
  if (!clip) {
    throw new Error(`no clip "${clipName}" (has ${gltf.animations.map((a) => a.name).join(', ') || 'no clips'})`);
  }
  const mixer = new THREE.AnimationMixer(root);
  const action = mixer.clipAction(clip);
  action.play();
  action.paused = true;
  const d = clip.duration;
  function pose(t: number): void {
    const x = t * speed + phase;
    action.time = d > 0 ? (loop ? ((x % d) + d) % d : Math.min(d, Math.max(0, x))) : 0;
    mixer.update(0);
  }
  pose(0);
  return {mixer, clip, pose};
}

/**
 * One delayRender() hold for the life of a committed component. The hold opens in a layout effect, never during
 * render, so a render that React abandons opens nothing. The effect keeps the exact handle in its closure. The returned
 * release function and the cleanup of the effect close that handle, and whichever runs first closes it. It is closed at
 * most once, and a re-render never opens a second hold.
 */
export function useRenderHold(label: string): () => void {
  const current = useRef<number | null>(null);
  const released = useRef(false);
  useLayoutEffect(() => {
    if (released.current) {
      return undefined;
    }
    const handle = delayRender(label);
    current.current = handle;
    return () => {
      if (current.current === handle) {
        current.current = null;
        continueRender(handle);
      }
    };
    // The label names the hold and does not change it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return useCallback(() => {
    released.current = true;
    const handle = current.current;
    if (handle !== null) {
      current.current = null;
      continueRender(handle);
    }
  }, []);
}
