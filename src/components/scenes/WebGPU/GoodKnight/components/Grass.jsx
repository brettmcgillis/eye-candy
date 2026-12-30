/* eslint-disable camelcase,no-param-reassign */
import React, { memo, useCallback, useEffect, useMemo } from 'react';

import { mx_noise_float, smoothstep, vec3 } from 'three/tsl';

import {
  Grass as GrassField,
  createGrassUniforms,
  scatterDisk,
  setGrassUniforms,
} from '@elements/Grass';

function patches(material, { worldX, worldZ, data }) {
  const light = mx_noise_float(vec3(worldX.mul(1.2), 0.2, worldZ.mul(1.2)));
  const shade = smoothstep(-0.3, 0.38, light).mul(0.7).add(0.22);
  material.colorNode = material.colorNode.mul(shade).mul(data.y);
  return material;
}
function Grass({
  phase,
  tableau,
  avoid,
  count,
  height,
  pressers,
  pressReach,
  radius,
  rootColor,
  tipColor,
  width,
  windSpeed,
  windStrength,
}) {
  const uniforms = useMemo(() => createGrassUniforms({ windScale: 0.35 }), []);

  useEffect(() => {
    setGrassUniforms(uniforms, {
      bladeHeight: height,
      bladeWidth: width,
      pressReach,
      rootColor,
      tipColor,
      windSpeed,
      windStrength,
    });
  }, [
    height,
    pressReach,
    rootColor,
    tipColor,
    uniforms,
    width,
    windSpeed,
    windStrength,
  ]);

  const material = useMemo(
    () => ({
      blade: 'straight',
      windTime: tableau
        ? phase.sin().mul(2.5).add(phase.mul(3).sin().mul(0.32))
        : undefined,
      pressers,
      materialTransform: tableau ? patches : null,
    }),
    [phase, pressers, tableau]
  );

  const scatter = useCallback(
    (store) =>
      scatterDisk(store, { avoid, count, radius, scaleBase: 0.55, seed: 11 }),
    [avoid, count, radius]
  );

  return (
    <GrassField
      material={material}
      maxCount={count}
      receiveShadow
      scatter={scatter}
      uniforms={uniforms}
    />
  );
}

export default memo(Grass);
