import React, { lazy } from 'react';
import { FaPlane } from 'react-icons/fa';

function SceneIcon() {
  return <FaPlane color="#111827" />;
}

export default {
  id: 'flyingHigh',
  label: 'Flying High',
  channel: 'webgpu',
  area: 'showcase',
  addedAt: '2026-11-11',
  icon: SceneIcon,
  Component: lazy(() => import('./FlyingHigh')),
};
