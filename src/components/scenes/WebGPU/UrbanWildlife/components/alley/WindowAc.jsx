import React, { memo, useRef } from 'react';

import { useFrame } from '@react-three/fiber';

import { useSurface } from './surfaceContext';

const W = 0.66;
const H = 0.42;
const D = 0.62;
const SILL = -0.7;
const Y = SILL + H / 2;
const Z = 0.12;
const FRONT = Z + D / 2;
const GAP = (1.1 - W) / 2;
const PLASTIC = { color: '#a39c88', roughness: 0.6 };
const GRILLE_SLATS = 11;
const PLEATS = 7;
const DROP_FALL = 2.3;
const DROP_PERIOD = 2.6;

function Grille() {
  return (
    <group position={[-0.06, Y - 0.05, FRONT + 0.012]}>
      <mesh position={[0, 0, -0.01]}>
        <boxGeometry args={[0.48, 0.3, 0.01]} />
        <meshStandardMaterial color="#141414" roughness={0.9} />
      </mesh>
      {Array.from({ length: GRILLE_SLATS }, (_, i) => (
        <mesh
          key={i}
          position={[0, -0.14 + (i / (GRILLE_SLATS - 1)) * 0.28, 0.006]}
          rotation={[-0.55, 0, 0]}
        >
          <boxGeometry args={[0.48, 0.022, 0.004]} />
          <meshStandardMaterial {...PLASTIC} />
        </mesh>
      ))}
    </group>
  );
}

function Controls() {
  return (
    <group position={[W / 2 - 0.08, Y + 0.08, FRONT + 0.008]}>
      <mesh>
        <boxGeometry args={[0.1, 0.2, 0.012]} />
        <meshStandardMaterial color="#b9b3a2" roughness={0.6} />
      </mesh>
      {[0.05, -0.04].map((y) => (
        <mesh key={y} position={[0, y, 0.012]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.022, 0.022, 0.018, 16]} />
          <meshStandardMaterial color="#3a3a38" roughness={0.5} />
        </mesh>
      ))}
    </group>
  );
}

function SideVents({ side }) {
  return (
    <group position={[side * (W / 2 + 0.002), Y, Z - 0.1]}>
      {Array.from({ length: 6 }, (_, i) => (
        <mesh key={i} position={[0, -0.13 + i * 0.05, 0]}>
          <boxGeometry args={[0.004, 0.014, 0.3]} />
          <meshStandardMaterial color="#1a1a1a" roughness={0.9} />
        </mesh>
      ))}
    </group>
  );
}

function Accordion({ side }) {
  const x0 = side * (W / 2);
  const step = GAP / PLEATS;
  return (
    <group position={[x0, Y, 0.04]}>
      {Array.from({ length: PLEATS }, (_, i) => (
        <mesh
          key={i}
          position={[side * (step * (i + 0.5)), 0, 0]}
          rotation={[0, i % 2 ? 0.3 : -0.3, 0]}
        >
          <boxGeometry args={[step * 1.15, H - 0.02, 0.006]} />
          <meshStandardMaterial color="#7d786c" roughness={0.85} />
        </mesh>
      ))}
    </group>
  );
}

function Bracket({ x, material }) {
  const under = SILL - 0.02;
  return (
    <group position={[x, 0, 0]}>
      <mesh position={[0, under, 0.22]} material={material}>
        <boxGeometry args={[0.035, 0.035, 0.46]} />
      </mesh>
      <mesh
        position={[0, under - 0.2, 0.21]}
        rotation={[-0.76, 0, 0]}
        material={material}
      >
        <boxGeometry args={[0.03, 0.03, 0.56]} />
      </mesh>
    </group>
  );
}

function Drip() {
  const ref = useRef();
  useFrame(({ clock }) => {
    const t = (clock.elapsedTime % DROP_PERIOD) / DROP_PERIOD;
    const fall = Math.max(0, t - 0.55) / 0.45;
    ref.current.position.y = SILL - 0.03 - fall * fall * DROP_FALL;
    ref.current.scale.setScalar(t < 0.55 ? t / 0.55 : 1);
  });
  return (
    <mesh ref={ref} position={[W / 2 - 0.05, SILL, FRONT - 0.06]}>
      <sphereGeometry args={[0.012, 8, 6]} />
      <meshStandardMaterial color="#9fb4c8" roughness={0.05} metalness={0.4} />
    </mesh>
  );
}

function WindowAc({ position, rotation }) {
  const casing = useSurface('casing');
  const darkMetal = useSurface('darkMetal');
  return (
    <group position={position} rotation={rotation}>
      <mesh position={[0, Y, Z]} material={casing} castShadow receiveShadow>
        <boxGeometry args={[W, H, D]} />
      </mesh>
      <mesh position={[0, Y, FRONT + 0.004]}>
        <boxGeometry args={[W - 0.02, H - 0.02, 0.008]} />
        <meshStandardMaterial {...PLASTIC} />
      </mesh>
      <Grille />
      <Controls />
      <SideVents side={1} />
      <SideVents side={-1} />
      <Accordion side={1} />
      <Accordion side={-1} />
      <mesh position={[0, Y + H / 2 + 0.03, 0.03]} material={darkMetal}>
        <boxGeometry args={[1.1, 0.06, 0.06]} />
      </mesh>
      <Bracket x={-W / 2 + 0.08} material={darkMetal} />
      <Bracket x={W / 2 - 0.08} material={darkMetal} />
      <Drip />
    </group>
  );
}

export default memo(WindowAc);
