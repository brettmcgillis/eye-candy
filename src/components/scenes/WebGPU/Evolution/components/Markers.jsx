/* eslint-disable no-param-reassign */
import React, { memo, useMemo, useRef } from 'react';

import { useFrame } from '@react-three/fiber';

import * as THREE from 'three/webgpu';

const MAX = 8;

function useMaterial(color, opacity = 1) {
  return useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color,
        depthWrite: opacity >= 1,
        opacity,
        transparent: opacity < 1,
      }),
    [color, opacity]
  );
}

function GoalMarkers({ framesRef, color }) {
  const groups = useRef([]);
  const material = useMaterial(color);

  useFrame(({ clock }) => {
    const goals = framesRef.current.curr?.goals ?? [];
    const pulse = 1 + 0.06 * Math.sin(clock.elapsedTime * 4);
    groups.current.forEach((group, k) => {
      const goal = goals[k];
      if (!group) return;
      group.visible = Boolean(goal);
      if (goal) {
        group.position.set(goal.x, 0.012 + k * 0.0005, goal.z);
        group.scale.setScalar(pulse);
      }
    });
  });

  return Array.from({ length: MAX }, (_, k) => (
    <group
      key={k}
      ref={(node) => {
        groups.current[k] = node;
      }}
      visible={false}
    >
      <mesh material={material} rotation-x={-Math.PI / 2}>
        <ringGeometry args={[0.42, 0.52, 48]} />
      </mesh>
      <mesh material={material} rotation-x={-Math.PI / 2}>
        <circleGeometry args={[0.12, 24]} />
      </mesh>
    </group>
  ));
}

export const Goals = memo(GoalMarkers);

function TeamRingLayer({ framesRef, layout, homeColor, awayColor }) {
  const rings = useRef([]);
  const home = useMaterial(homeColor, 0.85);
  const away = useMaterial(awayColor, 0.85);
  const agents = useMemo(
    () => layout.bodies.filter((b) => b.role === 'agent'),
    [layout]
  );

  useFrame(() => {
    const pos = framesRef.current.curr?.pos;
    if (!pos) return;
    agents.forEach((entry, k) => {
      const ring = rings.current[k];
      if (!ring) return;
      const n = entry.body.pos.length / 3;
      let x = 0;
      let z = 0;
      for (let i = 0; i < n; i += 1) {
        x += pos[(entry.vertexStart + i) * 3];
        z += pos[(entry.vertexStart + i) * 3 + 2];
      }
      ring.position.set(x / n, 0.01, z / n);
    });
  });

  return agents.map((entry, k) => (
    <mesh
      key={entry.index}
      material={entry.team === 1 ? away : home}
      ref={(node) => {
        rings.current[k] = node;
      }}
      rotation-x={-Math.PI / 2}
    >
      <ringGeometry args={[1.05, 1.18, 56]} />
    </mesh>
  ));
}

export const TeamRings = memo(TeamRingLayer);
