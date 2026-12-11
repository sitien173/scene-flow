import {type CSSProperties, type FC, type ReactNode, useEffect, useState} from 'react';
import {AbsoluteFill, cancelRender, continueRender, delayRender, staticFile} from 'remotion';
import {manifest} from '../lib/manifest';
import './theme.css';

type LookSection = Record<string, string | number>;
type LookData = {
  palette?: LookSection;
  background?: LookSection;
  caption?: LookSection;
};

const FONT_FACES = [
  {
    weight: '600',
    file: 'fonts/BeVietnamPro-vietnamese-600.woff2',
    unicodeRange:
      'U+0102-0103,U+0110-0111,U+0128-0129,U+0168-0169,U+01A0-01A1,U+01AF-01B0,U+0300-0301,U+0303-0304,U+0308-0309,U+0323,U+0329,U+1EA0-1EF9,U+20AB',
  },
  {
    weight: '700',
    file: 'fonts/BeVietnamPro-vietnamese-700.woff2',
    unicodeRange:
      'U+0102-0103,U+0110-0111,U+0128-0129,U+0168-0169,U+01A0-01A1,U+01AF-01B0,U+0300-0301,U+0303-0304,U+0308-0309,U+0323,U+0329,U+1EA0-1EF9,U+20AB',
  },
  {
    weight: '800',
    file: 'fonts/BeVietnamPro-vietnamese-800.woff2',
    unicodeRange:
      'U+0102-0103,U+0110-0111,U+0128-0129,U+0168-0169,U+01A0-01A1,U+01AF-01B0,U+0300-0301,U+0303-0304,U+0308-0309,U+0323,U+0329,U+1EA0-1EF9,U+20AB',
  },
  {
    weight: '600',
    file: 'fonts/BeVietnamPro-latin-600.woff2',
    unicodeRange:
      'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD',
  },
  {
    weight: '700',
    file: 'fonts/BeVietnamPro-latin-700.woff2',
    unicodeRange:
      'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD',
  },
  {
    weight: '800',
    file: 'fonts/BeVietnamPro-latin-800.woff2',
    unicodeRange:
      'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD',
  },
  {
    weight: '600',
    file: 'fonts/BeVietnamPro-latin-ext-600.woff2',
    unicodeRange:
      'U+0100-02AF,U+0304,U+0308,U+0329,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF',
  },
  {
    weight: '700',
    file: 'fonts/BeVietnamPro-latin-ext-700.woff2',
    unicodeRange:
      'U+0100-02AF,U+0304,U+0308,U+0329,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF',
  },
  {
    weight: '800',
    file: 'fonts/BeVietnamPro-latin-ext-800.woff2',
    unicodeRange:
      'U+0100-02AF,U+0304,U+0308,U+0329,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF',
  },
];

let fontLoadPromise: Promise<void> | null = null;

function ensureFontsLoaded(): Promise<void> {
  if (!fontLoadPromise) {
    fontLoadPromise = Promise.all(
      FONT_FACES.map(async ({weight, file, unicodeRange}) => {
        const face = new FontFace('Be Vietnam Pro', `url(${staticFile(file)}) format("woff2")`, {
          style: 'normal',
          weight,
          unicodeRange,
        });
        try {
          const loaded = await face.load();
          document.fonts.add(loaded);
        } catch (error) {
          throw new Error(`Failed to load font ${file}: ${String(error)}`);
        }
      }),
    ).then(() => undefined);
  }
  return fontLoadPromise;
}

function buildStageStyle(): CSSProperties {
  const look = manifest.look as LookData;
  const vars: Record<string, string> = {};
  for (const [key, value] of Object.entries(look.palette ?? {})) {
    if (typeof value === 'string') {
      vars[`--${key}`] = value;
    }
  }
  for (const [key, value] of Object.entries(look.background ?? {})) {
    if (typeof value === 'string') {
      vars[`--bg-${key}`] = value;
    }
  }
  for (const [key, value] of Object.entries(look.caption ?? {})) {
    if (typeof value === 'string') {
      vars[`--caption-${key}`] = value;
    }
  }

  const bg = look.background ?? {};
  const kind = String(bg.kind ?? 'dots');
  const pitch = Number(bg.pitch ?? 60);
  const style: CSSProperties & Record<string, string> = {...vars};

  if (kind === 'dots') {
    style.backgroundImage = 'radial-gradient(circle, var(--bg-color) 3px, transparent 3.5px)';
    style.backgroundSize = `${pitch}px ${pitch}px`;
    style.backgroundPosition = `${pitch / 2}px ${pitch / 2}px`;
  } else if (kind === 'grid') {
    style.backgroundImage =
      'linear-gradient(var(--bg-color) 1px, transparent 1px), linear-gradient(90deg, var(--bg-color) 1px, transparent 1px)';
    style.backgroundSize = `${pitch}px ${pitch}px`;
  } else if (kind === 'gradient') {
    style.backgroundImage = 'linear-gradient(180deg, var(--bg-color), var(--bg-to))';
  } else {
    style.backgroundColor = 'var(--bg-color)';
  }
  return style;
}

export const Stage: FC<{children: ReactNode}> = ({children}) => {
  const [handle] = useState(() => delayRender('Loading Be Vietnam Pro fonts'));

  useEffect(() => {
    ensureFontsLoaded()
      .then(() => continueRender(handle))
      .catch((error) => cancelRender(error));
  }, [handle]);

  return (
    <AbsoluteFill className="sf-stage" style={buildStageStyle()}>
      {children}
    </AbsoluteFill>
  );
};
