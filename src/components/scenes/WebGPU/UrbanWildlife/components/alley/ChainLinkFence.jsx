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

import { useSurface } from './surfaceContext';

const HEIGHT = 2.3;
const POST_RADIUS = 0.032;
const RAIL_RADIUS = 0.02;
const FRAME_RADIUS = 0.018;
const MESH_CELL = 0.06;
const WIRE = 0.09;
const POST_SPACING = 2.6;
const GATE_WIDTH = 4;

function useMeshMaterial(width, height) {
  const material = useMemo(() => {
    const m = new THREE.MeshStandardNodeMaterial({
      transparent: true,
      side: THREE.DoubleSide,
      depthWrite: false,
      metalness: 0.85,
      roughness: 0.4,
    });
    const p = uv().mul(vec2(width, height)).div(MESH_CELL);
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
  }, [width, height]);
  useEffect(() => () => material.dispose(), [material]);
  return material;
}

function Cylinder({ from, to, radius }) {
  const steel = useSurface('steel');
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
    <mesh
      position={position}
      quaternion={quaternion}
      material={steel}
      castShadow
    >
      <cylinderGeometry args={[radius, radius, length, 10]} />
    </mesh>
  );
}

function Post({ x, z }) {
  return (
    <Cylinder
      from={[x, 0, z]}
      to={[x, HEIGHT + 0.05, z]}
      radius={POST_RADIUS}
    />
  );
}

function Panel({ x0, x1, z }) {
  const width = x1 - x0;
  const material = useMeshMaterial(width, HEIGHT - 0.06);
  const posts = useMemo(() => {
    const count = Math.max(1, Math.round(width / POST_SPACING));
    return Array.from(
      { length: count + 1 },
      (_, i) => x0 + (i / count) * width
    );
  }, [x0, width]);
  const top = HEIGHT - 0.04;
  return (
    <group>
      {posts.map((x) => (
        <Post key={x} x={x} z={z} />
      ))}
      <Cylinder
        from={[x0, top, z - 0.04]}
        to={[x1, top, z - 0.04]}
        radius={RAIL_RADIUS}
      />
      <Cylinder
        from={[x0, 0.06, z - 0.04]}
        to={[x1, 0.06, z - 0.04]}
        radius={0.006}
      />
      <mesh
        position={[(x0 + x1) / 2, HEIGHT / 2 + 0.03, z - 0.03]}
        material={material}
      >
        <planeGeometry args={[width, HEIGHT - 0.06]} />
      </mesh>
    </group>
  );
}

function GateLeaf({ hingeX, z, width, dir, angle }) {
  const h = HEIGHT - 0.12;
  const material = useMeshMaterial(width - 0.06, h - 0.06);
  const x = dir * width;
  return (
    <group
      position={[hingeX + dir * 0.06, 0, z]}
      rotation={[0, dir * angle, 0]}
    >
      <Cylinder
        from={[0, 0.08, 0]}
        to={[0, h + 0.06, 0]}
        radius={FRAME_RADIUS}
      />
      <Cylinder
        from={[x, 0.08, 0]}
        to={[x, h + 0.06, 0]}
        radius={FRAME_RADIUS}
      />
      <Cylinder from={[0, h, 0]} to={[x, h, 0]} radius={FRAME_RADIUS} />
      <Cylinder from={[0, 0.12, 0]} to={[x, 0.12, 0]} radius={FRAME_RADIUS} />
      <Cylinder from={[0, 0.12, 0]} to={[x, h, 0]} radius={0.01} />
      <mesh position={[x / 2, (h + 0.12) / 2, 0]} material={material}>
        <planeGeometry args={[width - 0.06, h - 0.06]} />
      </mesh>
    </group>
  );
}

function ChainLinkFence({ leftX, rightX, z, gateAngle }) {
  const gateLeft = rightX - GATE_WIDTH - POST_RADIUS;
  const leaf = GATE_WIDTH / 2 - 0.1;
  return (
    <group>
      <Panel x0={leftX + POST_RADIUS} x1={gateLeft} z={z} />
      <Post x={rightX - POST_RADIUS} z={z} />
      <GateLeaf
        hingeX={gateLeft}
        z={z}
        width={leaf}
        dir={1}
        angle={gateAngle}
      />
      <GateLeaf
        hingeX={rightX - POST_RADIUS}
        z={z}
        width={leaf}
        dir={-1}
        angle={gateAngle * 0.7}
      />
    </group>
  );
}

export default memo(ChainLinkFence);
