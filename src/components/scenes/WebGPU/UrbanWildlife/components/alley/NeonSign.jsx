import React, { memo, useEffect, useMemo, useRef } from 'react';

import { useFrame } from '@react-three/fiber';

import { Color } from 'three';
import { texture, uniform, vec3 } from 'three/tsl';
import * as THREE from 'three/webgpu';

import neonTexture, { NEON_ASPECT } from '../../utils/alley/neonTexture';

const DEPTH = 0.12;
const HEIGHT = 0.62;

function buzz(t, flicker) {
  const slot = Math.floor(t * 9);
  const r = Math.abs(Math.sin(slot * 91.7 + 13.3) * 43758.5453) % 1;
  if (r < flicker * 0.25) return 0.08;
  if (r < flicker * 0.6) return 0.6 + 0.4 * Math.abs(Math.sin(t * 120));
  return 1;
}

function NeonSign({
  text,
  color,
  color2,
  intensity,
  lightIntensity,
  flicker,
  position,
  mountSide = 1,
}) {
  const lightRef = useRef();
  const width = HEIGHT * NEON_ASPECT;
  const map = useMemo(() => neonTexture(text), [text]);
  const u = useMemo(
    () => ({
      color: uniform(new Color()),
      color2: uniform(new Color()),
      level: uniform(1),
      map: texture(map),
    }),
    []
  );

  const faceMaterial = useMemo(() => {
    const m = new THREE.MeshBasicNodeMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
      side: THREE.DoubleSide,
      fog: false,
    });
    const s = u.map;
    m.colorNode = u.color
      .mul(s.r)
      .add(vec3(1).mul(s.g).mul(0.9))
      .add(u.color2.mul(s.b).mul(1.5))
      .mul(u.level);
    return m;
  }, [u]);

  useEffect(() => {
    u.map.value = map;
    return () => map.dispose();
  }, [u, map]);

  useEffect(() => {
    u.color.value.set(color);
    u.color2.value.set(color2);
  }, [u, color, color2]);

  useEffect(() => () => faceMaterial.dispose(), [faceMaterial]);

  useFrame(({ clock }) => {
    const level = buzz(clock.elapsedTime, flicker);
    u.level.value = intensity * level;
    if (lightRef.current) lightRef.current.intensity = lightIntensity * level;
  });

  return (
    <group position={position}>
      <mesh castShadow>
        <boxGeometry args={[width + 0.08, HEIGHT + 0.08, DEPTH]} />
        <meshStandardMaterial
          color="#121214"
          roughness={0.55}
          metalness={0.6}
        />
      </mesh>
      {[1, -1].map((side) => (
        <mesh
          key={side}
          position={[0, 0, side * (DEPTH / 2 + 0.006)]}
          rotation={[0, side > 0 ? 0 : Math.PI, 0]}
          material={faceMaterial}
        >
          <planeGeometry args={[width, HEIGHT]} />
        </mesh>
      ))}
      {[HEIGHT / 2 - 0.06, -HEIGHT / 2 + 0.06].map((y) => (
        <mesh key={y} position={[mountSide * (width / 2 + 0.2), y, 0]}>
          <boxGeometry args={[0.4, 0.035, 0.035]} />
          <meshStandardMaterial
            color="#1a1a1c"
            roughness={0.7}
            metalness={0.7}
          />
        </mesh>
      ))}
      <mesh position={[mountSide * (width / 2 + 0.4), 0, 0]}>
        <boxGeometry args={[0.02, HEIGHT + 0.1, 0.16]} />
        <meshStandardMaterial color="#1a1a1c" roughness={0.7} metalness={0.7} />
      </mesh>
      <pointLight
        ref={lightRef}
        color={color}
        intensity={lightIntensity}
        distance={10}
        decay={1.6}
      />
    </group>
  );
}

export default memo(NeonSign);
