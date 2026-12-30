import React, { lazy } from 'react';
import { GiDna2 } from 'react-icons/gi';

function SceneIcon() {
  return <GiDna2 color="#141414" size={24} />;
}

export default {
  id: 'evolution',
  label: 'Evolution',
  channel: 'webgpu',
  area: 'wip',
  icon: SceneIcon,
  Component: lazy(() => import('./Evolution')),
};
