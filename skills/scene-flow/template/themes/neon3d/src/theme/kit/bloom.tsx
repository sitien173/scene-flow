// Post processing: bloom, the screen effects of the transitions, and ACES tone mapping, in linear light.
// Bloom comes from @react-three/postprocessing (postprocessing mipmap blur). The notes record why.
import type {FC} from 'react';
import {useEffect, useMemo, useState} from 'react';
import {useThree} from '@react-three/fiber';
import {Bloom, EffectComposer, ToneMapping} from '@react-three/postprocessing';
import {BlendFunction, Effect, EffectAttribute, ToneMappingMode} from 'postprocessing';
import * as THREE from 'three';
import {useRenderHold} from './glb';

/** The most white a flash adds to a frame. build.py caps flashes at 3 per second. */
export const FLASH_CAP = 0.6;

const LENS = /* glsl */ `
  uniform float uGlitch;
  uniform float uTime;
  uniform float uVignette;
  float hash(float n) { return fract(sin(n) * 43758.5453); }
  void mainImage(const in vec4 inputColor, const in vec2 uv0, out vec4 outputColor) {
    vec2 uv = uv0;
    float frame = floor(uTime * 30.0);
    if (uGlitch > 0.0) {
      float row = floor(uv.y * 26.0);
      if (hash(row * 13.1 + frame * 7.7) > 1.0 - 0.4 * uGlitch) {
        uv.x += (hash(row + frame * 3.3) - 0.5) * 0.14 * uGlitch;
      }
    }
    vec4 color = texture2D(inputBuffer, uv);
    if (uGlitch > 0.0) {
      color.r = texture2D(inputBuffer, uv + vec2(0.008 * uGlitch, 0.0)).r;
      color.b = texture2D(inputBuffer, uv - vec2(0.008 * uGlitch, 0.0)).b;
    }
    color.rgb *= mix(1.0, 1.0 - smoothstep(0.32, 0.98, distance(uv0, vec2(0.5, 0.46))), uVignette);
    outputColor = vec4(color.rgb, inputColor.a);
  }`;

const COVER = /* glsl */ `
  uniform vec3 uTint;
  uniform float uTintAmount;
  uniform float uFlash;
  void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
    vec3 color = mix(inputColor.rgb, uTint, clamp(uTintAmount, 0.0, 1.0));
    color += vec3(clamp(uFlash, 0.0, ${FLASH_CAP.toFixed(2)}));
    outputColor = vec4(color, inputColor.a);
  }`;

export type ScreenFx = {tint: THREE.Color | null; tintAmount: number; flash: number; glitch: number; time: number};

// The passes run in this order: NeonLens, Bloom, NeonCover, ToneMapping. Each is its own pass (mergeMode "none"). The
// postprocessing library gives every effect of one pass the same input buffer, so bloom in the same pass as the cover
// would still see the scene under a full color fill. A separate pass after bloom hides the scene and its glow.

/** Vignette and glitch slices. It reads the input buffer at other points, so it is a convolution effect. */
class NeonLens extends Effect {
  constructor() {
    super('NeonLens', LENS, {
      blendFunction: BlendFunction.NORMAL,
      attributes: EffectAttribute.CONVOLUTION,
      uniforms: new Map<string, THREE.Uniform>([
        ['uGlitch', new THREE.Uniform(0)],
        ['uTime', new THREE.Uniform(0)],
        ['uVignette', new THREE.Uniform(0.55)],
      ]),
    });
  }

  set(fx: ScreenFx): void {
    this.uniforms.get('uGlitch')!.value = fx.glitch;
    this.uniforms.get('uTime')!.value = fx.time;
  }
}

/** Color fill for a fly and the capped flash. */
class NeonCover extends Effect {
  constructor() {
    super('NeonCover', COVER, {
      blendFunction: BlendFunction.NORMAL,
      uniforms: new Map<string, THREE.Uniform>([
        ['uTint', new THREE.Uniform(new THREE.Color())],
        ['uTintAmount', new THREE.Uniform(0)],
        ['uFlash', new THREE.Uniform(0)],
      ]),
    });
  }

  set(fx: ScreenFx): void {
    if (fx.tint) {
      (this.uniforms.get('uTint')!.value as THREE.Color).copy(fx.tint);
    }
    this.uniforms.get('uTintAmount')!.value = fx.tintAmount;
    this.uniforms.get('uFlash')!.value = fx.flash;
  }
}

// The composer of @react-three/postprocessing is built after the first commit, through state updates. ThreeCanvas draws a
// frame with advance() before that, so the first frame of a render would stay empty. FirstDraw waits until the composer
// exists, draws again for each of the next commits, and only then releases the render hold. The hold is released on
// unmount too, so a canvas that goes away early never blocks the render.
const SETTLE_DRAWS = 2;

const FirstDraw: FC<{time: number; ready: boolean}> = ({time, ready}) => {
  const advance = useThree((state) => state.advance);
  const [draws, setDraws] = useState(0);
  const release = useRenderHold('neon3d: waiting for the composer');
  useEffect(() => {
    if (!ready || draws > SETTLE_DRAWS) {
      return;
    }
    advance(time * 1000);
    if (draws < SETTLE_DRAWS) {
      setDraws(draws + 1);
    } else {
      // ThreeCanvas draws every later frame. This effect draws no more after the hold is released.
      release();
      setDraws(draws + 1);
    }
  }, [advance, draws, ready, release, time]);
  return null;
};

/** The composer of the canvas. The uniforms follow the props on every render, so the pixels depend only on the frame. */
export const Post: FC<{fx: ScreenFx}> = ({fx}) => {
  const lens = useMemo(() => new NeonLens(), []);
  const cover = useMemo(() => new NeonCover(), []);
  const [composer, setComposer] = useState<unknown>(null);
  lens.set(fx);
  cover.set(fx);
  return (
    <>
      <EffectComposer ref={setComposer} multisampling={4} enableNormalPass={false} mergeMode="none">
        <primitive object={lens} />
        <Bloom mipmapBlur intensity={1.6} radius={0.85} luminanceThreshold={0.9} luminanceSmoothing={0.2} />
        <primitive object={cover} />
        <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      </EffectComposer>
      <FirstDraw time={fx.time} ready={composer !== null} />
    </>
  );
};
