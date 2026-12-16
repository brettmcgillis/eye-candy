import React, { memo, useMemo } from 'react';

import * as THREE from 'three';

import CigaretteButts from '@elements/CigaretteButts/CigaretteButts';
import SecurityCamera from '@elements/SecurityCamera/SecurityCamera';

const BULB = [0, 2.42, 0.2];

function BackDoor({ position, rotation, lightColor, lightIntensity }) {
  const target = useMemo(() => new THREE.Object3D(), []);

  return (
    <group position={position} rotation={rotation}>
      <mesh position={[0, 1.12, 0.03]} receiveShadow>
        <boxGeometry args={[1.18, 2.3, 0.06]} />
        <meshStandardMaterial color="#1b1d1f" roughness={0.6} metalness={0.5} />
      </mesh>
      <mesh position={[0, 1.06, 0.065]} castShadow receiveShadow>
        <boxGeometry args={[1, 2.08, 0.04]} />
        <meshStandardMaterial
          color="#26392f"
          roughness={0.55}
          metalness={0.35}
        />
      </mesh>
      <mesh position={[0, 1.02, 0.1]} castShadow>
        <boxGeometry args={[0.8, 0.05, 0.05]} />
        <meshStandardMaterial color="#8d8f90" roughness={0.3} metalness={0.9} />
      </mesh>
      <mesh position={[0, 0.08, 0.32]} castShadow receiveShadow>
        <boxGeometry args={[1.5, 0.16, 0.6]} />
        <meshStandardMaterial color="#4a4845" roughness={0.95} />
      </mesh>

      <mesh position={[0, BULB[1] + 0.06, 0.1]}>
        <boxGeometry args={[0.04, 0.04, 0.2]} />
        <meshStandardMaterial color="#111" roughness={0.6} metalness={0.6} />
      </mesh>
      <mesh position={BULB}>
        <sphereGeometry args={[0.055, 16, 12]} />
        <meshStandardMaterial
          color={lightColor}
          emissive={lightColor}
          emissiveIntensity={8}
          toneMapped={false}
        />
      </mesh>
      <mesh position={BULB}>
        <cylinderGeometry args={[0.085, 0.085, 0.17, 8, 2, true]} />
        <meshStandardMaterial color="#0d0d0d" wireframe />
      </mesh>
      <primitive object={target} position={[0, 0, 2.6]} />
      <spotLight
        position={BULB}
        target={target}
        color={lightColor}
        intensity={lightIntensity}
        distance={9}
        angle={1.05}
        penumbra={0.7}
        decay={1.5}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.0008}
      />

      <SecurityCamera position={[0.9, 2.3, 0]} rotation={[0.35, -0.6, 0]} />
      <CigaretteButts position={[0.25, 0.004, 0.95]} scale={0.7} />
    </group>
  );
}

export default memo(BackDoor);
