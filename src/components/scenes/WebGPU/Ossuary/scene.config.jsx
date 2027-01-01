import React, { lazy } from 'react';
import { FaBone } from 'react-icons/fa';

function SceneIcon() {
  return <FaBone color="#e6dcc8" />;
}

export default {
  id: 'ossuary',
  label: 'Ossuary',
  channel: 'webgpu',
  area: 'wip',
  icon: SceneIcon,
  Component: lazy(() => import('./Ossuary')),
};
