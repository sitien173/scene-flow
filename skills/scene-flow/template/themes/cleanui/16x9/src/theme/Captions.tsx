import type {FC} from 'react';
import {useCurrentFrame} from 'remotion';
import {manifest} from '../lib/manifest';
import './layout.css';

export const Captions: FC = () => {
  const frame = useCurrentFrame();
  const t = frame / manifest.fps;

  const active = manifest.captions.find((cap) => t >= cap.start && t < cap.end);
  if (!active) {
    return null;
  }

  return (
    <div id="kara">
      <div className="kc" data-caption="subtitle">
        <span className="kin">{active.units.map((unit) => unit.text).join(' ')}</span>
      </div>
    </div>
  );
};
