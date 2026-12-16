import React, { memo, useMemo } from 'react';

import * as THREE from 'three';

const RADIUS = 0.05;
const OFFSET = 0.075;
const BEND_Y = 0.42;
const OUTLET = [0.34, 0.1];
const PIPE = { color: '#3d4245', metalness: 0.7, roughness: 0.45 };

function Drainpipe({ wallX, z, height }) {
  const elbow = useMemo(() => {
    const a = new THREE.Vector3(OFFSET, BEND_Y, 0);
    const b = new THREE.Vector3(OFFSET + OUTLET[0], OUTLET[1], 0);
    const dir = b.clone().sub(a);
    return {
      position: a.clone().add(b).multiplyScalar(0.5).toArray(),
      quaternion: new THREE.Quaternion().setFromUnitVectors(
        new THREE.Vector3(0, 1, 0),
        dir.clone().normalize()
      ),
      length: dir.length(),
      end: b.toArray(),
    };
  }, []);

  const straps = [1.4, 2.9, 4.4, 5.9].filter((y) => y < height - 0.3);
  const run = height - BEND_Y;

  return (
    <group position={[wallX, 0, z]}>
      <mesh position={[OFFSET, BEND_Y + run / 2, 0]} castShadow>
        <cylinderGeometry args={[RADIUS, RADIUS, run, 12]} />
        <meshStandardMaterial {...PIPE} />
      </mesh>
      <mesh position={[OFFSET, BEND_Y, 0]} castShadow>
        <sphereGeometry args={[RADIUS * 1.02, 12, 8]} />
        <meshStandardMaterial {...PIPE} />
      </mesh>
      <mesh position={elbow.position} quaternion={elbow.quaternion} castShadow>
        <cylinderGeometry args={[RADIUS, RADIUS * 1.15, elbow.length, 12]} />
        <meshStandardMaterial {...PIPE} />
      </mesh>
      {straps.map((y) => (
        <mesh key={y} position={[OFFSET / 2 + 0.01, y, 0]}>
          <boxGeometry args={[OFFSET + 0.03, 0.03, RADIUS * 2.3]} />
          <meshStandardMaterial {...PIPE} />
        </mesh>
      ))}
      <mesh position={[elbow.end[0] + 0.12, 0.025, 0]} receiveShadow>
        <boxGeometry args={[0.5, 0.05, 0.28]} />
        <meshStandardMaterial color="#5b5852" roughness={0.95} />
      </mesh>
    </group>
  );
}

export default memo(Drainpipe);
