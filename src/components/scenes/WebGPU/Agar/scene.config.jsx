import React, { lazy, memo } from 'react';

const SceneIcon = memo(function SceneIcon() {
  return (
    <svg
      width="26"
      height="26"
      viewBox="0 0 32 32"
      role="img"
      aria-label="Agar"
    >
      <circle cx="16" cy="16" r="15" fill="#120f13" />
      <g fill="white">
        <circle cx="11" cy="11" r="5.61" />
        <circle cx="15.83" cy="11.0" r="1.92" />
        <circle cx="14.41" cy="14.41" r="1.27" />
        <circle cx="11.0" cy="15.83" r="2.27" />
        <circle cx="7.59" cy="14.41" r="2.37" />
        <circle cx="6.17" cy="11.0" r="1.31" />
        <circle cx="7.59" cy="7.59" r="1.8" />
        <circle cx="11.0" cy="6.17" r="2.59" />
        <circle cx="14.41" cy="7.59" r="1.67" />
        <circle cx="22.5" cy="20" r="4.4" />
        <circle cx="22" cy="9" r="1.8" />
        <circle cx="12" cy="23" r="2.8" />
        <circle cx="17" cy="17" r="1.2" />
        <circle cx="19" cy="26" r="1.1" />
      </g>
      <circle cx="11" cy="11" r="2.5" fill="#120f13" />
    </svg>
  );
});

export default {
  id: 'agar',
  label: 'Agar',
  channel: 'webgpu',
  area: 'showcase',
  addedAt: '2027-01-01',
  icon: SceneIcon,
  Component: lazy(() => import('./Agar')),
};
