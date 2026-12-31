import React, { lazy } from 'react';
import { GiSplashyStream } from 'react-icons/gi';

function SceneIcon() {
  return <GiSplashyStream color="#1d4c3f" size={24} />;
}

export default {
  id: 'upstreamDownstream',
  label: 'Upstream/Downstream',
  channel: 'webgpu',
  area: 'showcase',
  addedAt: '2026-09-26',
  icon: SceneIcon,
  Component: lazy(() => import('./UpstreamDownstream')),
};
