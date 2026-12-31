import React, { lazy } from 'react';
import { GiCandleLight } from 'react-icons/gi';

function SceneIcon() {
  return <GiCandleLight color="#fbbf24" />;
}

export default {
  id: 'burningAtBothEnds',
  label: 'Burning At Both Ends',
  channel: 'webgpu',
  area: 'showcase',
  addedAt: '2026-05-04',
  icon: SceneIcon,
  Component: lazy(() => import('./BurningAtBothEnds')),
};
