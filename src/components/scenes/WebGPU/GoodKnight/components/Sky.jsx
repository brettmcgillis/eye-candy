/* eslint-disable camelcase */
import React, { memo, useEffect, useMemo } from 'react';

import {
  color,
  mix,
  mx_noise_float,
  positionLocal,
  smoothstep,
  vec3,
} from 'three/tsl';
import { BackSide, MeshBasicNodeMaterial } from 'three/webgpu';

function Sky({ mood, sky }) {
  const material = useMemo(() => {
    const m = new MeshBasicNodeMaterial({
      side: BackSide,
      fog: false,
      depthWrite: false,
    });
    const d = positionLocal.normalize();
    const zenith = color(
      { night: '#080a20', mist: '#48586d', sun: '#598aaa' }[mood]
    );
    const warm = color(
      { night: '#fc4526', mist: '#eef9ff', sun: '#ffdb92' }[mood]
    );
    const clouds = mx_noise_float(d.mul(vec3(4, 15, 4))).add(
      mx_noise_float(d.mul(vec3(12, 37, 12))).mul(0.37)
    );
    const height = smoothstep(0.03, 0.37, d.y.add(clouds.mul(0.11)));
    const r = d.distance(vec3(0.59, 0.163, -0.792).normalize());
    const glow = r.mul(-4).exp().mul(0.95).add(r.mul(-17).exp().mul(2));
    const disc = smoothstep(0.031, 0.034, r).oneMinus().mul(5);
    m.colorNode = mix(color(sky), zenith, height).add(warm.mul(glow.add(disc)));
    return m;
  }, [mood, sky]);
  useEffect(() => () => material.dispose(), [material]);
  return (
    <mesh material={material} renderOrder={-1}>
      <sphereGeometry args={[32, 48, 24]} />
    </mesh>
  );
}
export default memo(Sky);
