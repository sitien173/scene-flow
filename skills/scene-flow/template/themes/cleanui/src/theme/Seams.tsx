import type {FC} from 'react';
import {useCurrentFrame} from 'remotion';
import {manifest} from '../lib/manifest';
import {toFrames} from '../lib/time';

type SlideRow = {
  exit: string;
  entry: string;
  cut: number;
  exDur: number;
  enDur: number;
  blur: number;
  fade: boolean;
};

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

export const Seams: FC = () => {
  const frame = useCurrentFrame();
  const {fps, seams, theme} = manifest;
  const t = frame / fps;
  const slides = (theme.slides ?? []) as SlideRow[];

  const rules: string[] = [];
  for (const slide of slides) {
    const cutFrame = toFrames(slide.cut, fps);
    const seam = seams.find(
      (row) => row.exit?.selector === slide.exit && row.entry?.selector === slide.entry,
    );
    const dir = seam?.exit?.dir ?? -1;

    // Outgoing side: completes at cutFrame - 1 so there is no opacity jump at the cut.
    const exitStart = slide.cut - slide.exDur;
    if (t >= exitStart && frame < cutFrame) {
      const span = Math.max(1 / fps, slide.exDur - 1 / fps);
      const p = clamp01((t - exitStart) / span);
      if (slide.fade) {
        const opacity = 1 - p * p;
        rules.push(`${slide.exit} { opacity: ${opacity.toFixed(4)}; }`);
      } else {
        const ease = p * p * p;
        const opacity = 1 - ease;
        const blur = slide.blur * ease;
        const xPct = 12 * dir * ease;
        rules.push(
          `${slide.exit} { opacity: ${opacity.toFixed(4)}; transform: translateX(${xPct.toFixed(3)}%); filter: blur(${blur.toFixed(2)}px); }`,
        );
      }
    }

    // Incoming side: starts at cutFrame and settles over enDur.
    if (frame >= cutFrame && t < slide.cut + slide.enDur) {
      const p = clamp01((t - slide.cut) / slide.enDur);
      if (slide.fade) {
        const opacity = 1 - (1 - p) * (1 - p);
        rules.push(`${slide.entry} { opacity: ${opacity.toFixed(4)}; }`);
      } else {
        const ease = 1 - (1 - p) ** 4;
        const opacity = ease;
        const blur = slide.blur * (1 - ease);
        const xPct = -10 * dir * (1 - ease);
        rules.push(
          `${slide.entry} { opacity: ${opacity.toFixed(4)}; transform: translateX(${xPct.toFixed(3)}%); filter: blur(${blur.toFixed(2)}px); }`,
        );
      }
    }
  }

  if (!rules.length) {
    return null;
  }
  return <style>{rules.join('\n')}</style>;
};
