import React, { memo, useRef } from 'react';

import { useFrame } from '@react-three/fiber';

import * as THREE from 'three';

import Magnum from '@elements/Magnum/Magnum';

const SCALE = 1;
const LIFT = 0.01;
const GRIP = 0.025;
const LOCKED = 0.035;
const FOLLOW = 7;

const right = new THREE.Vector3();
const left = new THREE.Vector3();

function GroundGun({ rootRef, rightHand, leftHand }) {
  const gun = useRef();
  const state = useRef(null);

  useFrame((_, delta) => {
    const root = rootRef.current;
    if (!root || !gun.current || !rightHand) return;
    root.worldToLocal(rightHand.getWorldPosition(right));
    root.worldToLocal((leftHand ?? rightHand).getWorldPosition(left));
    const yaw = Math.atan2(right.x - left.x, right.z - left.z) + 1.2;
    const s = state.current ?? { x: right.x, z: right.z, yaw };
    state.current = s;
    if (right.y < LOCKED) {
      const k = 1 - Math.exp(-FOLLOW * Math.min(delta, 0.1));
      s.x += (right.x - s.x) * k;
      s.z += (right.z - s.z) * k;
      s.yaw += (yaw - s.yaw) * k;
    }
    const fx = Math.sin(s.yaw);
    const fz = Math.cos(s.yaw);
    gun.current.position.set(s.x + fx * GRIP, LIFT, s.z + fz * GRIP);
    gun.current.rotation.set(0, s.yaw, Math.PI / 2);
  });

  return (
    <group ref={gun} scale={SCALE}>
      <Magnum />
    </group>
  );
}

export default memo(GroundGun);
