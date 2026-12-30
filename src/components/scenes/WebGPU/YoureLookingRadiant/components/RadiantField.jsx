import React, { memo } from 'react';

import useRadialShadowPipeline from '../hooks/useRadialShadowPipeline';
import FieldQuad from './FieldQuad';

function RadiantField({ config }) {
  const material = useRadialShadowPipeline(config);

  return <FieldQuad material={material} />;
}

export default memo(RadiantField);
