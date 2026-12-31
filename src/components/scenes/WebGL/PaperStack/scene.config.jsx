import React, { lazy } from 'react';
import { GiPapers } from 'react-icons/gi';

function SceneIcon() {
  return <GiPapers color="#111827" />;
}

export default {
  id: 'paperStack',
  label: 'Paper Stack',
  channel: 'webgl',
  area: 'showcase',
  addedAt: '2024-02-10',
  icon: SceneIcon,
  Component: lazy(() => import('./PaperStack')),
};
