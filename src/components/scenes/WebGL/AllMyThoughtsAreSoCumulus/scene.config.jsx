import React, { lazy } from 'react';

import { iconFile } from '@utils/appUtils';

function SceneIcon() {
  return (
    <img
      alt="All My Thoughts Are So Cumulus"
      src={iconFile('cumulus-icon.png')}
      style={{
        width: 'auto',
        height: 'calc(var(--overlay-icon-size) * 1.6)',
        objectFit: 'contain',
        verticalAlign: 'middle',
      }}
    />
  );
}

export default {
  id: 'allMyThoughtsAreSoCumulus',
  label: 'All My Thoughts Are So Cumulus',
  channel: 'webgl',
  area: 'showcase',
  addedAt: '2023-12-11',
  icon: SceneIcon,
  Component: lazy(() => import('./AllMyThoughtsAreSoCumulus')),
};
