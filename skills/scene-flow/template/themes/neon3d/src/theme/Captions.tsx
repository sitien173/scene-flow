import type {FC} from 'react';
import {useCurrentFrame} from 'remotion';
import {manifest} from '../lib/manifest';

// A word lights a little before its first syllable, and goes dark again when the next word lights.
const LEAD = 0.03;
const TAIL = 0.01;

export const Captions: FC = () => {
  const frame = useCurrentFrame();
  const t = frame / manifest.fps;

  const active = manifest.captions.find((cap) => t >= cap.start && t < cap.end);
  if (!active) {
    return null;
  }
  const {units} = active;

  return (
    <div id="kara">
      <div className="kc">
        <span className="kin" style={{opacity: 1}}>
          {units.map((unit, index) => {
            const on = Math.max(active.start, unit.t - LEAD);
            const off =
              (index + 1 < units.length ? Math.max(active.start, units[index + 1].t - LEAD) : active.end) - TAIL;
            const lit = t >= on && t < off;
            return (
              <span key={`${index}-${unit.text}`}>
                {index ? ' ' : null}
                <span className="kw">
                  <span className={lit ? 'kb kb-lit' : 'kb'}>{unit.text}</span>
                </span>
              </span>
            );
          })}
        </span>
      </div>
    </div>
  );
};
