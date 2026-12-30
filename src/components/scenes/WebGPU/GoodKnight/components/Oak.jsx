import React, { memo, useEffect, useMemo } from 'react';

import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  BufferGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Quaternion,
  Vector3,
} from 'three/webgpu';

import { mulberry32 } from '@utils/noise2d';

import Stump from './Stump';

function crown() {
  const rand = mulberry32(423);
  const wood = [];
  const positions = [];
  const colors = [];
  const up = new Vector3(0, 1, 0);
  const green = new Color('#445a1b');
  const gold = new Color('#bcc44b');
  const leaf = new Color();
  function branch(start, end, width, tip) {
    const direction = end.clone().sub(start);
    const limb = new CylinderGeometry(tip, width, direction.length(), 9);
    limb.translate(0, direction.length() / 2, 0);
    const axis = new Vector3().crossVectors(up, direction).normalize();
    limb.applyQuaternion(
      new Quaternion().setFromAxisAngle(axis, up.angleTo(direction))
    );
    limb.translate(...start.toArray());
    wood.push(limb);
  }
  function spray(center) {
    for (let i = 0; i < 200; i += 1) {
      const a = rand() * Math.PI * 2;
      const r = rand() ** 0.5 * 0.67;
      const x = center.x + r * Math.cos(a);
      const y = center.y + rand() * 0.6 - r * 0.55;
      const z = center.z + r * Math.sin(a);
      const dx = (rand() - 0.5) * 0.23;
      const dz = (rand() - 0.5) * 0.23;
      const dy = rand() * 0.11;
      const size = 0.44;
      positions.push(
        x - dx,
        y + dy,
        z - dz,
        x - dz * size,
        y,
        z + dx * size,
        x + dx,
        y - dy,
        z + dz * 1.32,
        x + dx,
        y - dy,
        z + dz * 1.32,
        x + dz * size,
        y + dy * 0.5,
        z - dx * size,
        x - dx,
        y + dy,
        z - dz
      );
      leaf.copy(green).lerp(gold, rand() ** 2);
      for (let j = 0; j < 6; j += 1) colors.push(leaf.r, leaf.g, leaf.b);
    }
  }
  for (let i = 0; i < 9; i += 1) {
    const a = i * 2.4;
    const radial = new Vector3(Math.cos(a), 0, Math.sin(a));
    const root = new Vector3(0, 0.26, 0);
    branch(
      root,
      radial
        .clone()
        .multiplyScalar(0.78 + 0.36 * rand())
        .setY(-0.05),
      0.24,
      0.025
    );
    const start = new Vector3(0, 1.12 + rand() * 0.67, 0);
    const fork = radial
      .clone()
      .multiplyScalar(0.73)
      .setY(start.y + 0.59);
    branch(start, fork, 0.26, 0.13);
    for (let j = -1; j <= 1; j += 1) {
      const end = radial
        .clone()
        .applyAxisAngle(up, 0.35 * j)
        .multiplyScalar(1.1 + rand() * 0.85)
        .setY(fork.y + rand() * 0.57);
      branch(fork, end, 0.14, 0.037);
      spray(end);
    }
  }
  const leaves = new BufferGeometry();
  leaves.setAttribute('position', new Float32BufferAttribute(positions, 3));
  leaves.setAttribute('color', new Float32BufferAttribute(colors, 3));
  leaves.computeVertexNormals();
  const branches = mergeGeometries(wood);
  wood.forEach((g) => g.dispose());
  return { branches, leaves };
}

function Oak({ position, radius, barkColor }) {
  const { branches, leaves } = useMemo(crown, []);
  useEffect(
    () => () => {
      branches.dispose();
      leaves.dispose();
    },
    [branches, leaves]
  );
  return (
    <>
      <Stump
        position={position}
        radius={radius}
        height={2.36}
        weathered
        barkColor={barkColor}
        woodColor={barkColor}
      />
      <group position={position}>
        <mesh geometry={branches} castShadow receiveShadow>
          <meshStandardMaterial color={barkColor} />
        </mesh>
        <mesh geometry={leaves} castShadow receiveShadow>
          <meshStandardMaterial vertexColors side={DoubleSide} />
        </mesh>
      </group>
    </>
  );
}
export default memo(Oak);
