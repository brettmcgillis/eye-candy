import React, { memo, useMemo } from 'react';

import { Cloud, Clouds } from '@react-three/drei';

import { radians } from '@utils/math';

import { ClayCloud } from './ClayParts';
import PaintedCloud from './PaintedCloud';

const SceneCloud = memo(function SceneCloud({
  paintConfig,
  position,
  rotation,
  scale,
  visible,
  seed,
  segments,
  volume,
  opacity,
  fade,
  growth,
  speed,
  boundsX,
  boundsY,
  boundsZ,
  color,
}) {
  const cloudPosition = useMemo(
    () => [position.x, position.y, position.z],
    [position.x, position.y, position.z]
  );

  const cloudRotation = useMemo(
    () => [radians(rotation.x), radians(rotation.y), radians(rotation.z)],
    [rotation.x, rotation.y, rotation.z]
  );

  const cloudBounds = useMemo(
    () => [boundsX, boundsY, boundsZ],
    [boundsX, boundsY, boundsZ]
  );

  if (paintConfig.claymation)
    return (
      <group
        userData={{ plotCloud: true }}
        position={cloudPosition}
        rotation={cloudRotation}
        scale={scale}
      >
        <ClayCloud controls={paintConfig} />
      </group>
    );
  if (paintConfig?.paintStyle && paintConfig.paintStyle !== 'original') {
    return <PaintedCloud controls={paintConfig} />;
  }

  return (
    <Clouds visible={visible} userData={{ plotCloud: true }}>
      <Cloud
        position={cloudPosition}
        rotation={cloudRotation}
        scale={scale}
        bounds={cloudBounds}
        seed={seed}
        segments={segments}
        volume={volume}
        opacity={opacity}
        fade={fade}
        growth={growth}
        speed={speed}
        color={color}
        castShadow
        receiveShadow
      />
    </Clouds>
  );
});

export default SceneCloud;
