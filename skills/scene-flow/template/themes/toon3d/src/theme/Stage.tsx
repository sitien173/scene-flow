import {type CSSProperties, type FC, type ReactNode, useEffect, useState} from 'react';
import {AbsoluteFill, cancelRender, staticFile, useCurrentFrame} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {useThree} from '@react-three/fiber';
import type * as THREE from 'three';
import {manifest} from '../lib/manifest';
import {toFrames} from '../lib/time';
import {OVERLAYS, VIGNETTES, WORLDS} from '../vignettes';
import {applyCam} from './kit/camera';
import {useRenderHold} from './kit/glb';
import {H, VignetteContext, vignetteRows, W} from './kit/frame';
import {LightContext, useModel} from './kit/look';
import {OverlayCamera} from './kit/overlay';
import {makePassSurface} from './kit/setting';
import {frameAt} from './Seams';
import './theme.css';

type LookSection = Record<string, string | number | boolean | null>;
type LookData = {palette?: LookSection; background?: LookSection; caption?: LookSection};

// Be Vietnam Pro, 3 weights in 3 subsets. The unicode ranges are the ones Google Fonts publishes.
const SUBSETS: Record<string, string> = {
  vietnamese:
    'U+0102-0103,U+0110-0111,U+0128-0129,U+0168-0169,U+01A0-01A1,U+01AF-01B0,U+0300-0301,U+0303-0304,U+0308-0309,U+0323,U+0329,U+1EA0-1EF9,U+20AB',
  latin: 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD',
  'latin-ext':
    'U+0100-02AF,U+0304,U+0308,U+0329,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF',
};
const WEIGHTS = ['600', '700', '800'];

let fontLoadPromise: Promise<void> | null = null;

function ensureFontsLoaded(): Promise<void> {
  fontLoadPromise ??= Promise.all(
    Object.entries(SUBSETS).flatMap(([subset, unicodeRange]) =>
      WEIGHTS.map(async (weight) => {
        const file = `fonts/BeVietnamPro-${subset}-${weight}.woff2`;
        const face = new FontFace('Be Vietnam Pro', `url(${staticFile(file)}) format("woff2")`, {
          style: 'normal',
          weight,
          unicodeRange,
        });
        try {
          document.fonts.add(await face.load());
        } catch (error) {
          throw new Error(`Failed to load font ${file}: ${String(error)}`);
        }
      }),
    ),
  ).then(() => undefined);
  return fontLoadPromise;
}

function buildStageStyle(): CSSProperties {
  const look = manifest.look as LookData;
  const vars: Record<string, string> = {};
  for (const [section, prefix] of [['palette', ''], ['background', 'bg-'], ['caption', 'caption-']] as const) {
    for (const [key, value] of Object.entries(look[section] ?? {})) {
      if (typeof value === 'string') {
        vars[`--${prefix}${key}`] = value;
      }
    }
  }
  return vars;
}

/** The world, the own objects of the vignette on screen, the near surface of a pass-through, and the camera of the frame. */
const World: FC = () => {
  const frame = useCurrentFrame();
  const camera = useThree((state) => state.camera) as THREE.PerspectiveCamera;
  const canvas = useThree((state) => state.gl.domElement);
  const pass = useModel(makePassSurface, []);
  const rows = vignetteRows();
  const f = frameAt(frame / manifest.fps, rows);
  // The camera is a pure function of the frame, set before anything is drawn. Nothing reads the scene graph for it.
  applyCam(camera, f.view);
  pass.group.visible = f.fill !== null;
  if (f.fill) {
    pass.set(f.fill.s, f.fill.color, f.light.tint.clone().multiplyScalar(f.light.dim), f.view);
  }
  // After the commit of this frame, the canvas says which frame it holds and where the near surface is in its sweep, as s in -1..1 over the full cover, or none. The
  // render-smoke check waits for this mark and reads it. No renderer logic depends on it.
  useEffect(() => {
    canvas.dataset.toonFrame = String(frame);
    canvas.dataset.toonFill = f.fill ? f.fill.s.toFixed(3) : 'none';
  });
  const WorldComponent = WORLDS[f.world] as FC<{state: unknown}>;
  return (
    <LightContext.Provider value={f.light}>
      <WorldComponent key={f.world} state={f.state} />
      {f.extras.map(({index, frozen}) => {
        const id = rows[index].id;
        const Vignette = VIGNETTES[id];
        return (
          <VignetteContext.Provider key={id} value={{id, frozen}}>
            <Vignette id={id} />
          </VignetteContext.Provider>
        );
      })}
      <primitive object={pass.group} />
    </LightContext.Provider>
  );
};

/** The 2D overlays of the vignette on screen, drawn through the camera of the frame. */
const Overlays: FC = () => {
  const frame = useCurrentFrame();
  const rows = vignetteRows();
  const f = frameAt(frame / manifest.fps, rows);
  const id = rows[f.index].id;
  const Overlay = OVERLAYS[id];
  return (
    <div className="tv-layer" data-vignette={id}>
      <OverlayCamera.Provider value={f.overlay}>
        <VignetteContext.Provider value={{id, frozen: null}}>
          <Overlay />
        </VignetteContext.Provider>
      </OverlayCamera.Provider>
    </div>
  );
};

export const Stage: FC<{children: ReactNode}> = ({children}) => {
  const release = useRenderHold('Loading Be Vietnam Pro fonts');
  const frame = useCurrentFrame();
  const {fps, scenes} = manifest;
  const [fontsReady, setFontsReady] = useState(false);

  useEffect(() => {
    ensureFontsLoaded()
      .then(() => setFontsReady(true))
      .catch((error) => cancelRender(error));
  }, []);

  // The canvas mounts only after the fonts are in, and the hold is released after the commit that mounts it, so the
  // canvas takes its own hold first.
  useEffect(() => {
    if (fontsReady) {
      release();
    }
  }, [fontsReady, release]);

  // The canvas lives for the toon scene only. The end card follows it.
  const toon = scenes.find((scene) => scene.id === 'toon') ?? scenes[0];
  const showWorld = fontsReady && frame < toFrames(toon.end, fps);

  return (
    <AbsoluteFill className="sf-stage" style={buildStageStyle()}>
      <div className="wrap" id="w-toon">
        {showWorld ? (
          <>
            <ThreeCanvas
              width={W}
              height={H}
              dpr={1}
              flat
              shadows="soft"
              gl={{antialias: true, alpha: false, preserveDrawingBuffer: true}}
              camera={{fov: 40, near: 0.1, far: 200, position: [0, 2, 10]}}
            >
              <World />
              
            </ThreeCanvas>
            <div id="toon3d-overlay" aria-hidden="true">
              <Overlays />
            </div>
          </>
        ) : null}
      </div>
      {children}
    </AbsoluteFill>
  );
};
