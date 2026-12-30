import React, { memo, useEffect, useMemo } from 'react';

import { Color, Vector3 } from 'three';
import {
  attribute,
  cameraPosition,
  clamp,
  float,
  fract,
  length,
  normalize,
  positionGeometry,
  smoothstep,
  time,
  uniform,
  vec3,
} from 'three/tsl';
import * as THREE from 'three/webgpu';

import { mulberry32 } from '@utils/noise2d';

function buildGeometry(count) {
  const rng = mulberry32(1337);
  const position = new Float32Array(count * 4 * 3);
  const drop = new Float32Array(count * 4 * 4);
  const index = new Uint32Array(count * 6);
  const corners = [
    [-0.5, 0],
    [0.5, 0],
    [0.5, 1],
    [-0.5, 1],
  ];
  for (let i = 0; i < count; i += 1) {
    const seed = [rng(), rng(), rng(), rng()];
    corners.forEach(([cx, cy], c) => {
      const v = i * 4 + c;
      position.set([cx, cy, 0], v * 3);
      drop.set(seed, v * 4);
    });
    index.set(
      [i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3],
      i * 6
    );
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(position, 3));
  g.setAttribute('drop', new THREE.BufferAttribute(drop, 4));
  g.setIndex(new THREE.BufferAttribute(index, 1));
  g.boundingSphere = new THREE.Sphere(new Vector3(), 1e4);
  return g;
}

function Rain({
  count,
  speed,
  length: streak,
  opacity,
  color,
  bounds,
  lights,
}) {
  const geometry = useMemo(() => buildGeometry(count), [count]);

  const u = useMemo(
    () => ({
      min: uniform(new Vector3()),
      size: uniform(new Vector3(1, 1, 1)),
      speed: uniform(9),
      streak: uniform(0.4),
      opacity: uniform(0.4),
      color: uniform(new Color()),
      lights: lights.map(() => ({
        position: uniform(new Vector3()),
        color: uniform(new Color()),
        reach: uniform(4),
      })),
    }),
    [lights.length]
  );

  const material = useMemo(() => {
    const m = new THREE.MeshBasicNodeMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    });
    const d = attribute('drop', 'vec4');
    const fall = fract(d.w.sub(time.mul(u.speed).div(u.size.y)));
    const center = u.min.add(vec3(d.x, fall, d.z).mul(u.size)).toVar();
    const toCam = cameraPosition.sub(center);
    const right = normalize(vec3(toCam.z, 0, toCam.x.negate()));
    const len = u.streak.mul(float(0.7).add(d.y.mul(0.6)));
    m.positionNode = center
      .add(right.mul(positionGeometry.x).mul(0.012))
      .add(vec3(0, positionGeometry.y.mul(len), 0));

    let lit = u.color.mul(0.15);
    u.lights.forEach((l) => {
      const dist = length(center.sub(l.position));
      lit = lit.add(l.color.mul(smoothstep(l.reach, 0, dist).pow(2)));
    });
    const along = positionGeometry.y;
    const fade = smoothstep(0, 0.4, along).mul(smoothstep(1, 0.6, along));
    const ground = clamp(center.y.mul(2), 0, 1);
    const near = smoothstep(0.4, 1.4, length(toCam));
    m.colorNode = lit.mul(u.opacity).mul(fade).mul(ground).mul(near);
    return m;
  }, [u]);

  useEffect(() => {
    u.min.value.set(bounds[0][0], 0, bounds[0][1]);
    u.size.value.set(
      bounds[1][0] - bounds[0][0],
      bounds[2],
      bounds[1][1] - bounds[0][1]
    );
    u.speed.value = speed;
    u.streak.value = streak;
    u.opacity.value = opacity;
    u.color.value.set(color);
    lights.forEach((l, i) => {
      u.lights[i].position.value.set(...l.position);
      u.lights[i].color.value.set(l.color).multiplyScalar(l.strength);
      u.lights[i].reach.value = l.reach;
    });
  }, [u, bounds, speed, streak, opacity, color, lights]);

  useEffect(() => () => geometry.dispose(), [geometry]);
  useEffect(() => () => material.dispose(), [material]);

  return <mesh geometry={geometry} material={material} frustumCulled={false} />;
}

export default memo(Rain);
