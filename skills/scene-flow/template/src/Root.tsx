import {Composition} from 'remotion';
import {Video} from './Video';
import {manifest, MANIFEST_VERSION} from './lib/manifest';
import {toFrames} from './lib/time';

export function Root() {
  if (manifest.version !== MANIFEST_VERSION) {
    throw new Error(
      `Unsupported src/manifest.json version ${manifest.version}; expected ${MANIFEST_VERSION}. Run build.py again.`,
    );
  }

  return (
    <Composition
      id="main"
      component={Video}
      width={manifest.width}
      height={manifest.height}
      fps={manifest.fps}
      durationInFrames={toFrames(manifest.end, manifest.fps)}
    />
  );
}
