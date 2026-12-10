import {type CSSProperties, type FC, type ReactNode, useEffect, useRef, useState} from 'react';
import {AbsoluteFill, cancelRender, staticFile, useCurrentFrame} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import type * as THREE from 'three';
import {manifest} from '../lib/manifest';
import {toFrames} from '../lib/time';
import {LABELS, PORTAL_COLORS, VIGNETTES} from '../vignettes';
import {Post} from './kit/bloom';
import {useRenderHold} from './kit/glb';
import {activeIndex, H, PortalContext, VignetteContext, vignetteRows, W} from './kit/frame';
import {typed} from './kit/motion';
import {FlyCamera, portalFill, transitionAt} from './Seams';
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

/** One portal ref for the vignette on screen. The key of the scope changes with the vignette, so a ref never outlives it. */
const PortalScope: FC<{children: ReactNode}> = ({children}) => {
  const portal = useRef<THREE.Object3D | null>(null);
  return <PortalContext.Provider value={portal}>{children}</PortalContext.Provider>;
};

/** The sky, floor, and models of the vignette on screen, and the post processing of the canvas. */
const World: FC = () => {
  const frame = useCurrentFrame();
  const rows = vignetteRows();
  const time = frame / manifest.fps;
  const k = activeIndex(time, rows);
  const Vignette = VIGNETTES[rows[k].id];
  if (!Vignette) {
    throw new Error(`neon3d: no component for vignette ${rows[k].id} in src/vignettes/index.ts`);
  }
  const tr = transitionAt(time, rows, PORTAL_COLORS);
  return (
    <>
      <PortalScope key={rows[k].id}>
        <VignetteContext.Provider value={rows[k].id}>
          <Vignette id={rows[k].id} />
        </VignetteContext.Provider>
        <FlyCamera rows={rows} time={time} />
      </PortalScope>
      <Post
        fx={{
          tint: tr.tintOf ? portalFill(tr.tintOf) : null,
          tintAmount: tr.tintAmount,
          flash: tr.flash,
          glitch: tr.glitch,
          time,
        }}
      />
    </>
  );
};

/** The typed label of the vignette on screen. */
const Label: FC = () => {
  const frame = useCurrentFrame();
  const rows = vignetteRows();
  const time = frame / manifest.fps;
  const k = activeIndex(time, rows);
  const spec = LABELS[rows[k].id];
  if (!spec) {
    return null;
  }
  const row = rows[k];
  const start = typeof spec.start === 'string' ? row.beats[spec.start] - row.t : spec.start;
  if (typeof start !== 'number' || Number.isNaN(start)) {
    throw new Error(`neon3d: vignette ${row.id} label starts at beat ${String(spec.start)}, which is not in vignettes.json`);
  }
  const state = typed(spec.text, time - row.t, {start});
  return (
    <div
      className="nv-text"
      style={{
        left: W / 2,
        top: H * 5 / 32,
        textShadow: `0 0 18px ${spec.glow}, 0 0 4px rgba(0,0,0,0.9)`,
        visibility: state.visible ? 'visible' : 'hidden',
      }}
    >
      <span>{state.text}</span>
      <span className="nv-caret" style={{opacity: state.caret ? 1 : 0}} />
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

  // The canvas mounts only after the fonts are in: models paint text into canvas textures once, on mount, and a
  // texture painted earlier would keep fallback glyphs. The hold is released after the commit that mounts the canvas,
  // so the canvas takes its own hold first.
  useEffect(() => {
    if (fontsReady) {
      release();
    }
  }, [fontsReady, release]);

  // The canvas lives for the neon scene only. The end card follows it.
  const neon = scenes.find((scene) => scene.id === 'neon') ?? scenes[0];
  const showWorld = fontsReady && frame < toFrames(neon.end, fps);

  return (
    <AbsoluteFill className="sf-stage" style={buildStageStyle()}>
      <div className="wrap" id="w-neon">
        {showWorld ? (
          <>
            <ThreeCanvas
              width={W}
              height={H}
              dpr={1}
              flat
              gl={{antialias: false, alpha: false, preserveDrawingBuffer: true}}
              camera={{fov: 40, near: 0.1, far: 120, position: [0, 2, 10]}}
            >
              <World />
            </ThreeCanvas>
            <div id="neon3d-overlay" aria-hidden="true">
              <Label />
            </div>
          </>
        ) : null}
      </div>
      {children}
    </AbsoluteFill>
  );
};
