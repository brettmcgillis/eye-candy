import React, { memo, useEffect, useMemo } from 'react';

import {
  abs,
  floor,
  fwidth,
  length,
  max,
  min,
  mix,
  mod,
  positionWorld,
  smoothstep,
  uniform,
} from 'three/tsl';
import * as THREE from 'three/webgpu';

import { PITCH } from '@modules/evolution';

const LINE = 0.06;
const POST = 0.07;

function lineMask(d) {
  return smoothstep(0, fwidth(d).mul(1.5), abs(d).sub(LINE * 0.5)).oneMinus();
}

function createPitchMaterial() {
  const u = {
    grass: uniform(new THREE.Color('#bfe3a6')),
    stripe: uniform(new THREE.Color('#afd896')),
    paint: uniform(new THREE.Color('#ffffff')),
  };
  const material = new THREE.MeshStandardNodeMaterial({ roughness: 1 });
  const p = positionWorld.xz;
  const grass = mix(u.grass, u.stripe, mod(floor(p.x.div(1.25)), 2));
  const edge = max(abs(p.x).sub(PITCH.halfX), abs(p.y).sub(PITCH.halfZ));
  const inside = smoothstep(-0.02, 0.02, edge).oneMinus();
  const box = max(
    abs(abs(p.x).sub(PITCH.halfX - 1)).sub(1),
    abs(p.y).sub(PITCH.goalHalfWidth + 0.8)
  );
  const lines = max(
    max(lineMask(edge), lineMask(box).mul(inside)),
    max(lineMask(p.x).mul(inside), lineMask(length(p).sub(1.6)))
  );
  const turf = mix(grass.mul(0.9), grass, inside);
  material.colorNode = mix(turf, u.paint, min(lines, 1));
  return { material, uniforms: u };
}

function Goal({ side }) {
  const x = side * PITCH.halfX;
  const back = side * (PITCH.halfX + PITCH.goalDepth);
  const w = PITCH.goalHalfWidth;
  const h = PITCH.goalHeight;
  return (
    <group>
      {[-w, w].map((z) => (
        <mesh castShadow key={z} position={[x, h / 2, z]}>
          <cylinderGeometry args={[POST, POST, h, 10]} />
          <meshStandardMaterial color="#ffffff" />
        </mesh>
      ))}
      <mesh castShadow position={[x, h, 0]} rotation-x={Math.PI / 2}>
        <cylinderGeometry args={[POST, POST, w * 2, 10]} />
        <meshStandardMaterial color="#ffffff" />
      </mesh>
      <mesh position={[(x + back) / 2, h / 2, 0]}>
        <boxGeometry args={[PITCH.goalDepth, h, w * 2]} />
        <meshStandardMaterial
          color="#ffffff"
          opacity={0.18}
          transparent
          wireframe
        />
      </mesh>
    </group>
  );
}

function Boards() {
  const boards = [
    [0, PITCH.halfZ + 0.05, PITCH.halfX * 2 + 0.2, 0.1],
    [0, -PITCH.halfZ - 0.05, PITCH.halfX * 2 + 0.2, 0.1],
  ];
  const ends = [-1, 1].flatMap((side) => {
    const len = PITCH.halfZ - PITCH.goalHalfWidth;
    const z = PITCH.goalHalfWidth + len / 2;
    return [
      [side * (PITCH.halfX + 0.05), z, 0.1, len],
      [side * (PITCH.halfX + 0.05), -z, 0.1, len],
    ];
  });
  return [...boards, ...ends].map(([x, z, sx, sz]) => (
    <mesh key={`${x}:${z}`} position={[x, 0.15, z]} receiveShadow>
      <boxGeometry args={[sx, 0.3, sz]} />
      <meshStandardMaterial color="#ffffff" opacity={0.55} transparent />
    </mesh>
  ));
}

function Pitch({ config }) {
  const pitch = useMemo(createPitchMaterial, []);

  useEffect(() => {
    pitch.uniforms.grass.value.set(config.pitchColor);
    pitch.uniforms.stripe.value.set(config.pitchStripeColor);
  }, [config.pitchColor, config.pitchStripeColor, pitch]);

  useEffect(() => () => pitch.material.dispose(), [pitch]);

  return (
    <group>
      <mesh
        material={pitch.material}
        position-y={0.002}
        receiveShadow
        rotation-x={-Math.PI / 2}
      >
        <planeGeometry
          args={[(PITCH.halfX + PITCH.goalDepth) * 2 + 1, PITCH.halfZ * 2 + 1]}
        />
      </mesh>
      <Goal side={-1} />
      <Goal side={1} />
      <Boards />
    </group>
  );
}

export default memo(Pitch);
