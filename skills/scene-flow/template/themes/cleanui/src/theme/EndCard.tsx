import type {FC} from 'react';
import {AbsoluteFill, Img, staticFile} from 'remotion';
import {manifest} from '../lib/manifest';

export const EndCard: FC = () => {
  const {name, logo, slogan} = manifest.brand;
  return (
    <AbsoluteFill>
      <div className="wrap" id="w-ec">
        {logo ? (
          <Img id="ec-logo" src={staticFile(logo.replace(/^assets\//, ''))} alt="" />
        ) : null}
        <div id="ec-brand">{name}</div>
        <div id="ec-slogan">{slogan}</div>
      </div>
    </AbsoluteFill>
  );
};
