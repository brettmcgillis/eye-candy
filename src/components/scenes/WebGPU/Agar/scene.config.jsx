import React, { lazy, memo } from 'react';
import { PiFlaskFill } from 'react-icons/pi';

const SceneIcon = memo(function SceneIcon() {
  return <PiFlaskFill size={26} />;
});
export default {
  id: 'agar',
  label: 'Agar',
  channel: 'webgpu',
  area: 'wip',
  icon: SceneIcon,
  Component: lazy(() => import('./Agar')),
};
