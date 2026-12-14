import React, { memo, useMemo, useRef } from 'react';

import { useFrame } from '@react-three/fiber';

import * as THREE from 'three';

import BigGulp from '@elements/BigGulp/BigGulp';
import { Catfood } from '@elements/Catfood/Catfood';
import DoubleGulp from '@elements/DoubleGulp/DoubleGulp';
import LaysChips from '@elements/LaysChips/LaysChips';
import { Snickers } from '@elements/Snickers/Snickers';
import { SodaCan } from '@elements/SodaCan/SodaCan';

import { bendFromShelf, getPullAge, getShelf } from '../utils/story/shelfPull';
import { vectorFromObject } from '../utils/vectors';

const STORE_BODIES = [
  {
    Component: SodaCan,
    instancesKey: 'body1Instances',
    phase: 0,
    radiusTier: 0.7,
    scale: 0.02,
    scaleKey: 'body1Scale',
    spin: [0.5, 1.4, 0.3],
  },
  {
    Component: BigGulp,
    instancesKey: 'body2Instances',
    phase: 2.1,
    radiusTier: 0.85,
    scale: 0.007,
    scaleKey: 'body2Scale',
    spin: [0.4, 0.8, 1.3],
  },
  {
    Component: Snickers,
    instancesKey: 'body3Instances',
    phase: 4.2,
    radiusTier: 1.0,
    scale: 0.035,
    scaleKey: 'body3Scale',
    spin: [1.2, 0.5, 0.8],
  },
  {
    Component: DoubleGulp,
    instancesKey: 'body4Instances',
    phase: 1.05,
    radiusTier: 1.15,
    scale: 0.04,
    scaleKey: 'body4Scale',
    spin: [0.3, 1.1, 0.6],
  },
  {
    Component: LaysChips,
    instancesKey: 'body5Instances',
    phase: 3.15,
    radiusTier: 1.3,
    scale: 0.3,
    scaleKey: 'body5Scale',
    spin: [0.8, 0.4, 1.0],
  },
  {
    Component: Catfood,
    instancesKey: 'body6Instances',
    phase: 5.25,
    radiusTier: 1.45,
    scale: 0.04,
    scaleKey: 'body6Scale',
    spin: [0.9, 0.6, 1.1],
  },
];

// Deterministic per-instance random so values are stable across renders
function seededRand(seed) {
  const x = Math.sin(seed + 1) * 10000;
  return x - Math.floor(x);
}

const BOUNDS = new THREE.Box3();

const OrbitingBody = memo(function OrbitingBody({
  body,
  center,
  orbitProps,
  shelf,
  shelfPull,
}) {
  const groupRef = useRef(null);
  const footingRef = useRef(null);
  const orbit = useRef({ angle: 0, height: 0, radius: 0 });
  // Track accumulated rotation separately so we can seed the starting offset
  const rotState = useRef([...body.initRotation]);

  const { metricWorldScale, bodyOrbitRadius, bodyOrbitHeight, bodyOrbitSpeed } =
    orbitProps;
  const bodyScale = orbitProps[body.scaleKey] ?? 1;
  const orbitRadius = bodyOrbitRadius * body.radiusTier * body.radiusJitter;

  useFrame((state, delta) => {
    const group = groupRef.current;
    if (!group) return;

    const angle = state.clock.elapsedTime * bodyOrbitSpeed + body.phase;
    const place = orbit.current;
    place.angle = angle;
    place.height = bodyOrbitHeight + Math.sin(angle * 1.7) * 0.05;
    place.radius = orbitRadius;

    const age =
      shelf && shelfPull
        ? getPullAge(shelfPull, shelf, shelfPull.getSeconds())
        : null;
    if (age !== null) {
      if (footingRef.current === null) {
        group.rotation.set(0, body.initRotation[1], 0);
        group.updateWorldMatrix(true, true);
        BOUNDS.setFromObject(group);
        footingRef.current =
          (group.position.y - BOUNDS.min.y) / metricWorldScale;
      }
      bendFromShelf(place, shelf, footingRef.current, bodyOrbitSpeed, age);
    }

    group.position.set(
      center.x + Math.cos(place.angle) * place.radius * metricWorldScale,
      center.y + place.height * metricWorldScale,
      center.z + Math.sin(place.angle) * place.radius * metricWorldScale
    );

    if (age !== null && age < 0) {
      rotState.current = [0, body.initRotation[1], 0];
    } else {
      rotState.current[0] += delta * body.spin[0];
      rotState.current[1] += delta * body.spin[1];
      rotState.current[2] += delta * body.spin[2];
    }
    group.rotation.set(
      rotState.current[0],
      rotState.current[1],
      rotState.current[2]
    );
  });

  const { Component } = body;

  return (
    <group ref={groupRef} scale={body.scale * bodyScale * metricWorldScale}>
      <Component />
    </group>
  );
});

const OrbitingBodies = memo(function OrbitingBodies({
  blackHolePosition,
  metricWorldScale,
  bodyOrbitRadius,
  bodyOrbitHeight,
  bodyOrbitSpeed,
  body1Scale,
  body1Instances,
  body2Scale,
  body2Instances,
  body3Scale,
  body3Instances,
  body4Scale,
  body4Instances,
  body5Scale,
  body5Instances,
  body6Scale,
  body6Instances,
  shelfPull = null,
}) {
  const center = useMemo(
    () => vectorFromObject(blackHolePosition),
    [blackHolePosition]
  );

  const orbitProps = useMemo(
    () => ({
      metricWorldScale,
      bodyOrbitRadius,
      bodyOrbitHeight,
      bodyOrbitSpeed,
      body1Scale,
      body2Scale,
      body3Scale,
      body4Scale,
      body5Scale,
      body6Scale,
    }),
    [
      metricWorldScale,
      bodyOrbitRadius,
      bodyOrbitHeight,
      bodyOrbitSpeed,
      body1Scale,
      body2Scale,
      body3Scale,
      body4Scale,
      body5Scale,
      body6Scale,
    ]
  );

  // Stable per-instance configs: seeded random spin, rotation offset, and radius jitter
  const instanceConfigs = useMemo(() => {
    const counts = {
      body1Instances,
      body2Instances,
      body3Instances,
      body4Instances,
      body5Instances,
      body6Instances,
    };

    return STORE_BODIES.flatMap((body, bodyIndex) => {
      const instances = Math.max(0, Math.floor(counts[body.instancesKey] ?? 1));

      return Array.from({ length: instances }, (_, index) => {
        const seed = bodyIndex * 137 + index * 31;
        const r = (offset) => seededRand(seed + offset);

        // Even spacing + small jitter so they don't form a perfect ring
        const basePhase = (Math.PI * 2 * index) / Math.max(instances, 1);
        const phaseJitter =
          (r(0) - 0.5) * (Math.PI / Math.max(instances * 2, 1));

        return {
          ...body,
          phase: body.phase + basePhase + phaseJitter,
          // Small per-instance jitter (±5%) within the type's radius lane
          radiusJitter: 0.95 + r(9) * 0.1,
          // Per-instance spin: randomize magnitude and direction per axis
          spin: [
            body.spin[0] * (0.5 + r(1)) * (r(4) < 0.5 ? 1 : -1),
            body.spin[1] * (0.5 + r(2)) * (r(5) < 0.5 ? 1 : -1),
            body.spin[2] * (0.5 + r(3)) * (r(6) < 0.5 ? 1 : -1),
          ],
          // Random starting orientation so they don't tumble in lockstep
          initRotation: [
            r(7) * Math.PI * 2,
            r(8) * Math.PI * 2,
            r(9) * Math.PI * 2,
          ],
          key: `${body.instancesKey}-${index}`,
        };
      });
    });
  }, [
    body1Instances,
    body2Instances,
    body3Instances,
    body4Instances,
    body5Instances,
    body6Instances,
  ]);

  // Dealt out of step with the body list, so cans are not all taken first.
  const shelves = useMemo(() => {
    const count = instanceConfigs.length;
    return instanceConfigs.map((_, index) =>
      getShelf((index * 5) % count, count)
    );
  }, [instanceConfigs]);

  return instanceConfigs.map((body, index) => (
    <OrbitingBody
      key={body.key}
      body={body}
      center={center}
      orbitProps={orbitProps}
      shelf={shelves[index]}
      shelfPull={shelfPull}
    />
  ));
});

export default OrbitingBodies;
