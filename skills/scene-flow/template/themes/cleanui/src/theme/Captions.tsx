import type {CSSProperties, FC} from 'react';
import {useCurrentFrame} from 'remotion';
import {manifest} from '../lib/manifest';

const LEAD = 0.03;
const ENTER_DUR = 0.12;

const BAND_BOXES: Record<string, CSSProperties> = {
  top: {top: 290, left: 192, right: 192},
  mid: {top: 980, left: 120, right: 300},
};

export const Captions: FC = () => {
  const frame = useCurrentFrame();
  const t = frame / manifest.fps;

  const active = manifest.captions.find((cap) => t >= cap.start && t < cap.end);
  if (!active) {
    return null;
  }

  const scene = manifest.scenes.find((s) => t >= s.start && t < s.end);
  const bands = (manifest.theme.bands ?? {}) as Record<string, string>;
  const bandKey = scene ? bands[scene.id] ?? 'top' : 'top';
  const bandStyle = BAND_BOXES[bandKey] ?? BAND_BOXES.top;

  const progress = Math.min(1, Math.max(0, (t - active.start) / ENTER_DUR));
  const easeOut = 1 - (1 - progress) * (1 - progress);
  const translateY = 12 * (1 - easeOut);

  const isSide = Boolean(active.side && active.side !== 'top' && active.side !== 'bottom');
  const kcClass = isSide ? `kc ${active.side}` : 'kc';
  const kcStyle: CSSProperties = isSide ? {top: bandStyle.top} : bandStyle;

  return (
    <div id="kara">
      <div className={kcClass} style={kcStyle}>
        <span
          className="kin"
          style={{
            opacity: easeOut,
            transform: `translateY(${translateY.toFixed(2)}px)`,
          }}
        >
          {active.units.map((unit, index) => {
            const lit = t >= unit.t - LEAD;
            return (
              <span key={`${index}-${unit.text}`} className="kw">
                <span className={lit ? 'kb kb-lit' : 'kb'}>{unit.text}</span>
              </span>
            );
          })}
        </span>
      </div>
    </div>
  );
};
