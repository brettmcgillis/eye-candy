import React, { memo, useMemo } from 'react';

import * as THREE from 'three';

import DirtyCar from '@elements/DirtyCar/DirtyCar';

import Storefront from './Storefront';
import { useSurface } from './surfaceContext';

const SPAN = 60;
const CURB = 0.14;
const WALK = 2.6;
const ROAD = 9;
const FACADE_HEIGHT = 11;
export const STREET_DEPTH = WALK * 2 + ROAD;

function Sidewalk({ z, depth, curbSide }) {
  const pavement = useSurface('pavement');
  const concrete = useSurface('concrete');
  return (
    <group position={[0, 0, z - depth / 2]}>
      <mesh
        position={[0, CURB / 2 - 0.04, 0]}
        material={pavement}
        receiveShadow
      >
        <boxGeometry args={[SPAN, CURB + 0.08, depth]} />
      </mesh>
      <mesh
        position={[0, CURB / 2 - 0.04, curbSide * (depth / 2 - 0.12)]}
        material={concrete}
        receiveShadow
      >
        <boxGeometry args={[SPAN, CURB + 0.085, 0.24]} />
      </mesh>
    </group>
  );
}

function StreetLamp({ x, z, color, intensity }) {
  const steel = useSurface('darkMetal');
  const target = useMemo(() => new THREE.Object3D(), []);
  return (
    <group position={[x, CURB, z]}>
      <mesh position={[0, 3.6, 0]} material={steel} castShadow>
        <cylinderGeometry args={[0.07, 0.1, 7.2, 12]} />
      </mesh>
      <mesh
        position={[0, 7.1, 0.9]}
        rotation={[Math.PI / 2 - 0.12, 0, 0]}
        material={steel}
      >
        <cylinderGeometry args={[0.045, 0.05, 1.9, 10]} />
      </mesh>
      <mesh position={[0, 7.1, 1.85]} material={steel}>
        <boxGeometry args={[0.36, 0.14, 0.7]} />
      </mesh>
      <mesh position={[0, 7.02, 1.85]}>
        <boxGeometry args={[0.28, 0.02, 0.55]} />
        <meshBasicMaterial color={color} toneMapped={false} />
      </mesh>
      <primitive object={target} position={[0, 0, 0.9]} />
      <spotLight
        position={[0, 6.95, 1.85]}
        target={target}
        color={color}
        intensity={intensity}
        distance={18}
        angle={1.2}
        penumbra={0.7}
        decay={1.2}
      />
    </group>
  );
}

function CrossStreet({ z, lampColor, lampIntensity }) {
  const facade = useSurface('facade');
  const farWalk = z - WALK - ROAD;
  const facadeZ = farWalk - WALK;
  return (
    <group>
      <Sidewalk z={z} depth={WALK} curbSide={-1} />
      <Sidewalk z={farWalk} depth={WALK} curbSide={1} />
      <mesh
        position={[0, FACADE_HEIGHT / 2, facadeZ]}
        material={facade}
        receiveShadow
      >
        <planeGeometry args={[SPAN, FACADE_HEIGHT]} />
      </mesh>
      <Storefront position={[-0.6, CURB, facadeZ]} />
      <StreetLamp
        x={5.2}
        z={farWalk - 0.5}
        color={lampColor}
        intensity={lampIntensity}
      />
      <DirtyCar
        position={[-3.4, 0, farWalk + 1.15]}
        rotation={[0, Math.PI / 2, 0]}
        scale={0.021}
      />
    </group>
  );
}

export default memo(CrossStreet);
