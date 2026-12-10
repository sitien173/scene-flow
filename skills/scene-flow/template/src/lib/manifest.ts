import data from '../manifest.json';

export const MANIFEST_VERSION = 1;

type SeamSide = {selector: string; axis: string; dir: number; dur?: number};

export type Manifest = {
  version: number;
  fps: number;
  width: number;
  height: number;
  end: number;
  scenes: {id: string; start: number; end: number}[];
  t: Record<string, number>;
  seams: {
    id: string;
    cut: number;
    technique: string;
    entry: SeamSide;
    exit: SeamSide;
    blur?: number;
    swoosh?: boolean;
    type?: string;
  }[];
  captions: {start: number; end: number; side: string; units: {text: string; t: number; key?: boolean}[]}[];
  audio: {src: string; start: number; volume: number; loop: boolean}[];
  look: Record<string, unknown>;
  brand: {name: string; logo: string; slogan: string};
  theme: Record<string, unknown>;
};

export const manifest: Manifest = data;
