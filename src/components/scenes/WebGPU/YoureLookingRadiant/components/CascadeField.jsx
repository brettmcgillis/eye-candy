import React, { memo } from 'react';

import useCascadePipeline from '../hooks/useCascadePipeline';
import useFlatToneMapping from '../hooks/useFlatToneMapping';
import FieldQuad from './FieldQuad';

function CascadeField({ config }) {
  useFlatToneMapping();
  const material = useCascadePipeline(config);

  return <FieldQuad material={material} />;
}

export default memo(CascadeField);
