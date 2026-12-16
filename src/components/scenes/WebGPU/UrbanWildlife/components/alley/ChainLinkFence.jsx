import React, { memo, useEffect, useMemo } from 'react';

import {
  abs,
  float,
  fract,
  fwidth,
  max,
  mix,
  oneMinus,
  smoothstep,
  uv,
  vec2,
  vec3,
} from 'three/tsl';
import * as THREE from 'three/webgpu';

const HEIGHT = 2.3;
const POST_RADIUS = 0.032;
const RAIL_RADIUS = 0.02;
const MESH_CELL = 0.06;
const WIRE = 0.09;
const POST_SPACING = 2.6;
const STEEL = '#7d8286';

function createMeshMaterial(width) {
  const m = new THREE.MeshStandardNodeMaterial({
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
    metalness: 0.85,
    roughness: 0.4,
  });
  const p = uv().mul(vec2(width, HEIGHT)).div(MESH_CELL);
  const q = vec2(p.x.add(p.y), p.x.sub(p.y)).mul(0.5);
  const line = (v) => {
    const d = abs(fract(v).sub(0.5)).mul(2);
    const w = fwidth(v).mul(1.5);
    return smoothstep(oneMinus(WIRE).sub(w), oneMinus(WIRE).add(w), d);
  };
  const wires = max(line(q.x), line(q.y));
  const blur = smoothstep(0.15, 0.6, fwidth(q.x));
  m.opacityNode = mix(wires, float(0.22), blur);
  m.colorNode = vec3(0.5, 0.52, 0.54);
  return m;
}

function Cylinder({ from, to, radius }) {
  const { position, quaternion, length } = useMemo(() => {
    const a = new THREE.Vector3(...from);
    const b = new THREE.Vector3(...to);
    const dir = b.clone().sub(a);
    const q = new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      dir.clone().normalize()
    );
    return {
      position: a.add(b).multiplyScalar(0.5).toArray(),
      quaternion: q,
      length: dir.length(),
    };
  }, [from, to]);
  return (
    <mesh position={position} quaternion={quaternion} castShadow>
      <cylinderGeometry args={[radius, radius, length, 10]} />
      <meshStandardMaterial color={STEEL} metalness={0.8} roughness={0.45} />
    </mesh>
  );
}

function ChainLinkFence({ leftX, rightX, z }) {
  const width = rightX - leftX;
  const material = useMemo(() => createMeshMaterial(width), [width]);
  useEffect(() => () => material.dispose(), [material]);

  const posts = useMemo(() => {
    const count = Math.max(1, Math.round(width / POST_SPACING));
    return Array.from(
      { length: count + 1 },
      (_, i) => leftX + POST_RADIUS + (i / count) * (width - POST_RADIUS * 2)
    );
  }, [leftX, width]);

  const top = HEIGHT - 0.04;
  return (
    <group>
      {posts.map((x) => (
        <Cylinder
          key={x}
          from={[x, 0, z]}
          to={[x, HEIGHT + 0.05, z]}
          radius={POST_RADIUS}
        />
      ))}
      <Cylinder
        from={[leftX, top, z - 0.04]}
        to={[rightX, top, z - 0.04]}
        radius={RAIL_RADIUS}
      />
      <Cylinder
        from={[leftX, 0.06, z - 0.04]}
        to={[rightX, 0.06, z - 0.04]}
        radius={0.006}
      />
      <mesh
        position={[(leftX + rightX) / 2, HEIGHT / 2 + 0.03, z - 0.03]}
        material={material}
      >
        <planeGeometry args={[width - POST_RADIUS * 2, HEIGHT - 0.06]} />
      </mesh>
    </group>
  );
}

export default memo(ChainLinkFence);
