import React, { memo, useEffect, useMemo, useRef } from 'react';

import * as THREE from 'three';

import CigaretteButts from '@elements/CigaretteButts/CigaretteButts';
import SecurityCamera from '@elements/SecurityCamera/SecurityCamera';

import { useSurface } from './surfaceContext';

const BULB = [0, 2.42, 0.2];
const CAMERA_GRIME = '#8c8a83';

function useWeathered(ref) {
  useEffect(() => {
    const clones = [];
    ref.current?.traverse((o) => {
      if (!o.isMesh) return;
      const m = o.material.clone();
      m.color.set(CAMERA_GRIME);
      Object.assign(o, { material: m });
      clones.push(m);
    });
    return () => clones.forEach((m) => m.dispose());
  }, [ref]);
}

function BackDoor({ position, rotation, lightColor, lightIntensity }) {
  const target = useMemo(() => new THREE.Object3D(), []);
  const cameraRef = useRef();
  useWeathered(cameraRef);
  const doorMetal = useSurface('doorMetal');
  const darkMetal = useSurface('darkMetal');
  const steel = useSurface('steel');
  const concrete = useSurface('concrete');

  return (
    <group position={position} rotation={rotation}>
      <mesh position={[0, 1.12, 0.03]} material={darkMetal} receiveShadow>
        <boxGeometry args={[1.18, 2.3, 0.06]} />
      </mesh>
      <mesh
        position={[0, 1.06, 0.065]}
        material={doorMetal}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[1, 2.08, 0.04]} />
      </mesh>
      <mesh position={[0, 1.02, 0.1]} material={steel} castShadow>
        <boxGeometry args={[0.8, 0.05, 0.05]} />
      </mesh>
      <mesh
        position={[0, 0.08, 0.32]}
        material={concrete}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[1.5, 0.16, 0.6]} />
      </mesh>

      <mesh position={[0, BULB[1] + 0.06, 0.1]} material={darkMetal}>
        <boxGeometry args={[0.04, 0.04, 0.2]} />
      </mesh>
      <mesh position={BULB}>
        <sphereGeometry args={[0.055, 16, 12]} />
        <meshStandardMaterial
          color={lightColor}
          emissive={lightColor}
          emissiveIntensity={2.5}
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

      <group ref={cameraRef}>
        <SecurityCamera position={[0.9, 2.3, 0]} rotation={[0.35, -0.6, 0]} />
      </group>
      <CigaretteButts position={[0.25, 0.004, 0.95]} scale={0.7} />
    </group>
  );
}

export default memo(BackDoor);
