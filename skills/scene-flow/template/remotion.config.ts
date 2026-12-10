import {Config} from '@remotion/cli/config';

Config.setPublicDir('./assets');

// The WebGL backend of the browser. neon3d and toon3d draw with it. swangle is SwiftShader on ANGLE: it needs no GPU and
// no display, so it runs on a headless machine. SF_GL=vulkan uses a local GPU and renders faster. Pixels can differ
// between backends, so compare frames only within one backend. `--gl` on the command line wins.
const BACKENDS = ['swangle', 'angle', 'egl', 'swiftshader', 'vulkan', 'angle-egl'] as const;
const requested = process.env.SF_GL ?? 'swangle';
const backend = BACKENDS.find((name) => name === requested);
if (!backend) {
  throw new Error(`SF_GL=${requested} is not a backend. Use one of ${BACKENDS.join(', ')}.`);
}
Config.setChromiumOpenGlRenderer(backend);
