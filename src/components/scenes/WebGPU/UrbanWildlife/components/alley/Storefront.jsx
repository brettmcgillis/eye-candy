import React, { memo, useEffect, useMemo } from 'react';

import { Color } from 'three';
import {
  floor,
  fract,
  hash,
  mix,
  smoothstep,
  texture,
  uniform,
  uv,
  vec2,
  vec3,
} from 'three/tsl';
import * as THREE from 'three/webgpu';

import neonTexture, { NEON_ASPECT } from '../../utils/alley/neonTexture';
import Window from './Window';
import { useSurface } from './surfaceContext';

const UPPER = [
  [-6.2, 4.6, false],
  [-3.4, 4.6, true],
  [2.2, 4.6, false],
  [5, 4.6, false],
  [-6.2, 7.8, false],
  [-0.6, 7.8, true],
  [2.2, 7.8, false],
  [5, 7.8, true],
  [7.8, 4.6, true],
];

function useShopGlass(color) {
  const material = useMemo(() => {
    const m = new THREE.MeshBasicNodeMaterial({ toneMapped: false });
    const tint = uniform(new Color(color));
    const p = uv().mul(vec2(34, 6));
    const cell = floor(p);
    const f = fract(p);
    const h = hash(cell.x.add(cell.y.mul(97)));
    const h2 = hash(cell.x.mul(3.1).add(cell.y.mul(17)).add(5));
    const product = mix(vec3(0.9, 0.25, 0.2), vec3(0.2, 0.55, 0.9), h).mul(
      h2.mul(0.6).add(0.4)
    );
    const box = smoothstep(0.02, 0.08, f.x)
      .mul(smoothstep(0.98, 0.9, f.x))
      .mul(smoothstep(0.82, 0.7, f.y))
      .mul(smoothstep(0.05, 0.12, f.y));
    const shelf = smoothstep(0.08, 0, f.y);
    const back = tint.mul(0.55);
    m.colorNode = mix(mix(back, product, box.mul(0.85)), vec3(0.08), shelf);
    return m;
  }, [color]);
  useEffect(() => () => material.dispose(), [material]);
  return material;
}

function useOpenSign() {
  const map = useMemo(() => neonTexture('OPEN 24H'), []);
  const material = useMemo(() => {
    const m = new THREE.MeshBasicNodeMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    });
    const s = texture(map);
    m.colorNode = vec3(1, 0.15, 0.3)
      .mul(s.r)
      .add(vec3(1).mul(s.g).mul(0.8))
      .add(vec3(0.2, 0.6, 1).mul(s.b))
      .mul(2.2);
    return m;
  }, [map]);
  useEffect(
    () => () => {
      material.dispose();
      map.dispose();
    },
    [material, map]
  );
  return material;
}

function Storefront({ position, glowColor = '#ffcf8a' }) {
  const shutter = useSurface('shutter');
  const darkMetal = useSurface('darkMetal');
  const concrete = useSurface('concrete');
  const glass = useShopGlass(glowColor);
  const openSign = useOpenSign();

  return (
    <group position={position}>
      <mesh position={[-3.2, 1.45, 0.06]} material={shutter} receiveShadow>
        <boxGeometry args={[3.6, 2.9, 0.08]} />
      </mesh>
      <mesh position={[-3.2, 3.05, 0.16]} material={darkMetal} castShadow>
        <boxGeometry args={[3.9, 0.36, 0.3]} />
      </mesh>
      <mesh position={[2.4, 1.55, 0.04]} material={darkMetal}>
        <boxGeometry args={[4.4, 2.7, 0.06]} />
      </mesh>
      <mesh position={[2.4, 1.6, 0.08]} material={glass}>
        <planeGeometry args={[4.1, 2.3]} />
      </mesh>
      <mesh position={[3.15, 2.25, 0.12]} material={openSign}>
        <planeGeometry args={[0.5 * NEON_ASPECT, 0.5]} />
      </mesh>
      {[0.9, 2.4, 3.9].map((x) => (
        <mesh key={x} position={[x, 1.6, 0.1]} material={darkMetal}>
          <boxGeometry args={[0.07, 2.4, 0.06]} />
        </mesh>
      ))}
      <mesh position={[2.4, 0.2, 0.1]} material={concrete}>
        <boxGeometry args={[4.5, 0.4, 0.14]} />
      </mesh>
      <mesh position={[2.4, 3.2, 0.12]} material={darkMetal}>
        <boxGeometry args={[4.6, 0.55, 0.12]} />
      </mesh>
      <pointLight
        position={[2.4, 1.8, 1.4]}
        color={glowColor}
        intensity={22}
        distance={12}
        decay={1.6}
      />
      {UPPER.map(([x, y, lit]) => (
        <Window
          key={`${x}-${y}`}
          position={[x, y, 0]}
          lit={lit}
          color={glowColor}
        />
      ))}
    </group>
  );
}

export default memo(Storefront);
