import {createContext, useContext, type JSX, type ReactNode} from 'react';
import {manifest} from './manifest';

const SceneContext = createContext<string | null>(null);

export function SceneProvider({id, children}: {id: string; children: ReactNode}): JSX.Element {
  return <SceneContext.Provider value={id}>{children}</SceneContext.Provider>;
}

export function useCue(name: string): number {
  const id = useContext(SceneContext);
  const scene = manifest.scenes.find((entry) => entry.id === id);
  if (!scene) {
    throw new Error('useCue must be called inside a SceneProvider for a manifest scene');
  }
  if (!Object.hasOwn(manifest.t, name)) {
    throw new Error(`cue ${name} is not in src/manifest.json (scene ${id})`);
  }
  return manifest.t[name] - scene.start;
}

export function useCues(names: (string | undefined)[]): (number | undefined)[] {
  const id = useContext(SceneContext);
  const scene = manifest.scenes.find((entry) => entry.id === id);
  if (!scene) {
    throw new Error('useCues must be called inside a SceneProvider for a manifest scene');
  }
  return names.map((name) => {
    if (name === undefined) {
      return undefined;
    }
    if (!Object.hasOwn(manifest.t, name)) {
      throw new Error(`cue ${name} is not in src/manifest.json (scene ${id})`);
    }
    return manifest.t[name] - scene.start;
  });
}
