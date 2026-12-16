import React, { memo, useEffect, useMemo } from 'react';

import { Color } from 'three';
import { float, fract, smoothstep, uniform, uv } from 'three/tsl';
import * as THREE from 'three/webgpu';

const SIZE = [1.1, 1.4];

function Window({ position, rotation, lit, color }) {
  const glass = useMemo(() => {
    if (!lit) {
      return new THREE.MeshStandardNodeMaterial({
        color: '#05070a',
        roughness: 0.08,
        metalness: 0.2,
      });
    }
    const m = new THREE.MeshBasicNodeMaterial({ toneMapped: false });
    const tint = uniform(new Color(color));
    const slats = smoothstep(0.35, 0.5, fract(uv().y.mul(16)));
    const fall = smoothstep(0, 0.9, uv().y).mul(0.6).add(0.4);
    m.colorNode = tint.mul(float(0.35).add(slats.mul(0.65))).mul(fall);
    return m;
  }, [lit, color]);

  useEffect(() => () => glass.dispose(), [glass]);

  return (
    <group position={position} rotation={rotation}>
      <mesh position={[0, 0, 0.02]}>
        <boxGeometry args={[SIZE[0] + 0.16, SIZE[1] + 0.16, 0.04]} />
        <meshStandardMaterial color="#2a2522" roughness={0.9} />
      </mesh>
      <mesh position={[0, -SIZE[1] / 2 - 0.1, 0.07]} castShadow>
        <boxGeometry args={[SIZE[0] + 0.3, 0.07, 0.14]} />
        <meshStandardMaterial color="#55514c" roughness={0.95} />
      </mesh>
      <mesh position={[0, 0, 0.045]} material={glass}>
        <planeGeometry args={SIZE} />
      </mesh>
    </group>
  );
}

export default memo(Window);
