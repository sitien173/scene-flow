import {Audio, Sequence, staticFile} from 'remotion';
import {SceneProvider} from './lib/cue';
import {manifest} from './lib/manifest';
import {toFrames} from './lib/time';
import {SCENES} from './scenes';
import {Captions} from './theme/Captions';
import {EndCard} from './theme/EndCard';
import {Seams} from './theme/Seams';
import {Stage} from './theme/Stage';

const warnedScenes = new Set<string>();

export function Video() {
  const {audio, fps, scenes} = manifest;
  return (
    <Stage>
      {scenes.map(({id, start, end}) => {
        const Scene = Object.hasOwn(SCENES, id) ? SCENES[id] : id === 'ec' ? EndCard : undefined;
        if (!Scene && !warnedScenes.has(id)) {
          warnedScenes.add(id);
          console.warn(`No scene component registered for ${id}`);
        }

        const from = toFrames(start, fps);
        return (
          <Sequence key={id} name={id} from={from} durationInFrames={toFrames(end, fps) - from}>
            <SceneProvider id={id}>{Scene && <Scene />}</SceneProvider>
          </Sequence>
        );
      })}
      <Seams />
      <Captions />
      {audio.map(({src, start, volume, loop}, index) => (
        <Sequence key={index} from={toFrames(start, fps)} layout="none">
          <Audio src={staticFile(src)} volume={volume} loop={loop} />
        </Sequence>
      ))}
    </Stage>
  );
}
