import React, { memo, useMemo } from 'react';

import Skull from '@elements/Skull/Skull';
import { usePaintMaterialTransform } from '@modules/paintedRender';
import { radians } from '@utils/math';

import useBoneCoating, { smoothBonePieces } from './clayBones';

const smoothSkull = (pieces) =>
  smoothBonePieces(pieces, { iterations: 12, pinBoundaries: true });

const SceneSkull = memo(function SceneSkull({
  paintConfig,
  position,
  rotation,
  scale,
  visible,
  ...skullControls
}) {
  const coating = useBoneCoating(paintConfig, 'Skull');
  const materialTransform = usePaintMaterialTransform(
    paintConfig,
    '#8d7f75',
    'specimen',
    'skull'
  );
  const skullPosition = useMemo(
    () => [position.x, position.y, position.z],
    [position.x, position.y, position.z]
  );

  const skullRotation = useMemo(
    () => [radians(rotation.x), radians(rotation.y), radians(rotation.z)],
    [rotation.x, rotation.y, rotation.z]
  );

  return (
    <Skull
      geometryTransform={paintConfig.claymation ? smoothSkull : null}
      materialTransform={paintConfig.claymation ? coating : materialTransform}
      userData={{ plotAnatomy: 'skull' }}
      {...skullControls}
      position={skullPosition}
      rotation={skullRotation}
      scale={scale}
      visible={visible}
    />
  );
});

export default SceneSkull;
