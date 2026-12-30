import React, { memo, useEffect, useMemo } from 'react';

import * as THREE from 'three';

import {
  BRICK_TILE,
  createBrickMaterial,
  createBrickUniforms,
} from '../../utils/alley/brickMaterial';

function blankTexture() {
  const t = new THREE.DataTexture(new Uint8Array(4), 1, 1);
  t.needsUpdate = true;
  return t;
}

function BrickWall({
  width,
  height,
  position,
  rotation,
  maps,
  tint,
  brickScale,
  grime,
  wetness,
  seed = 0,
  graffiti = null,
}) {
  const u = useMemo(createBrickUniforms, []);
  const blank = useMemo(blankTexture, []);
  const material = useMemo(
    () => createBrickMaterial(u, blank, maps),
    [u, blank, maps]
  );

  useEffect(() => {
    u.size.value.set(width, height);
    u.tile.value = BRICK_TILE * brickScale;
    u.tint.value.set(tint);
    u.grime.value = grime;
    u.wetness.value = wetness;
    u.seed.value = seed;
  }, [u, width, height, brickScale, tint, grime, wetness, seed]);

  useEffect(() => {
    material.userData.graffitiNode.value = graffiti?.texture ?? blank;
    u.graffitiOpacity.value = graffiti ? graffiti.opacity : 0;
    if (!graffiti) return;
    u.graffitiCenter.value.set(...graffiti.center);
    u.graffitiSize.value.set(...graffiti.size);
  }, [material, u, blank, graffiti]);

  useEffect(
    () => () => {
      material.dispose();
      blank.dispose();
    },
    [material, blank]
  );

  return (
    <mesh
      position={position}
      rotation={rotation}
      material={material}
      receiveShadow
      castShadow
    >
      <planeGeometry args={[width, height]} />
    </mesh>
  );
}

export default memo(BrickWall);
