import React, { memo, useEffect, useMemo } from 'react';

import * as THREE from 'three';

import {
  createBrickMaterial,
  createBrickUniforms,
} from '../../utils/alley/brickMaterial';

const BRICK = [0.24, 0.075];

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
  brickColor,
  brickColor2,
  mortarColor,
  brickScale,
  grime,
  wetness,
  seed = 0,
  graffiti = null,
}) {
  const u = useMemo(createBrickUniforms, []);
  const blank = useMemo(blankTexture, []);
  const material = useMemo(() => createBrickMaterial(u, blank), [u, blank]);

  useEffect(() => {
    u.size.value.set(width, height);
    u.brick.value.set(BRICK[0] * brickScale, BRICK[1] * brickScale);
    u.mortar.value = 0.012 * brickScale;
    u.brickColor.value.set(brickColor);
    u.brickColor2.value.set(brickColor2);
    u.mortarColor.value.set(mortarColor);
    u.grime.value = grime;
    u.wetness.value = wetness;
    u.seed.value = seed;
  }, [
    u,
    width,
    height,
    brickScale,
    brickColor,
    brickColor2,
    mortarColor,
    grime,
    wetness,
    seed,
  ]);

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
