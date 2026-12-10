import type {FC} from 'react';
import {useCurrentFrame} from 'remotion';
import {manifest} from '../lib/manifest';

// A word lights a little before its first syllable and stays lit until the cue ends: unread words grey, read words ink.
const LEAD = 0.03;

// A unit that the manifest marks with `key: true` takes the key color of the look once it is lit.
const kbClass = (lit: boolean, key: boolean): string => (lit ? (key ? 'kb kb-lit kb-key' : 'kb kb-lit') : 'kb');

export const Captions: FC = () => {
  const frame = useCurrentFrame();
  const t = frame / manifest.fps;

  const active = manifest.captions.find((cap) => t >= cap.start && t < cap.end);
  if (!active) {
    return null;
  }

  return (
    <div id="kara">
      <div className="kc">
        <span className="kin">
          {active.units.map((unit, index) => (
            <span key={`${index}-${unit.text}`}>
              {index ? ' ' : null}
              <span className="kw">
                <span className={kbClass(t >= unit.t - LEAD, Boolean(unit.key))}>{unit.text}</span>
              </span>
            </span>
          ))}
        </span>
      </div>
    </div>
  );
};
