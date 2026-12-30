import React, { memo } from 'react';

import StudioFinish from '@postprocessing/WebGPU/studio';

function PostProcessing({
  ao = 0.55,
  bloom = 0.04,
  enabled = true,
  grain = 0.022,
  vignette = 0.35,
}) {
  if (!enabled) return null;

  return (
    <StudioFinish
      bloomStrength={bloom}
      grain={grain}
      lite
      occlusion={ao}
      vignette={vignette}
    />
  );
}

export default memo(PostProcessing);
