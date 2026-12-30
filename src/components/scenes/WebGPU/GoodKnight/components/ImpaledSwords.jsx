/* eslint-disable no-param-reassign */
import React, { memo, useLayoutEffect, useMemo, useRef, useState } from 'react';

import { useFrame } from '@react-three/fiber';
import { useRapier } from '@react-three/rapier';

import { Matrix4 } from 'three';

import { bodyMatrix } from '../utils/boneDriver';
import fan from '../utils/fan';
import Impalements from '../utils/impalements';
import { placeSwords } from '../utils/swordPlacement';
import Ivy from './Ivy';

const m = new Matrix4();
const pullBack = new Matrix4();

function ImpaledSwords({
  blades,
  generation,
  impalementsRef,
  placement,
  ivy,
  phase,
  ragdoll,
  rig,
  swordColliders,
  torsoTargets,
}) {
  const { rapier, world } = useRapier();

  const [sizes, setSizes] = useState(() => blades.map(() => 0));
  const impalements = useMemo(
    () =>
      new Impalements(world, rapier, ragdoll, blades, (records) => {
        const next = blades.map(() => 0);
        records.forEach(({ variant }) => {
          next[variant] += 1;
        });
        setSizes(next);
      }),
    [blades, ragdoll, rapier, world]
  );

  useLayoutEffect(() => {
    impalementsRef.current = impalements;
    return () => {
      impalements.dispose();
      impalementsRef.current = null;
    };
  }, [impalements, impalementsRef]);

  const placements = useMemo(() => {
    const arrange = placement.fan ? fan : placeSwords;
    return arrange(torsoTargets, blades, placement);
  }, [blades, placement, torsoTargets]);
  useLayoutEffect(() => {
    impalements.place(placements, rig);
  }, [impalements, placements, rig]);

  useLayoutEffect(
    () => impalements.setColliders(swordColliders),
    [impalements, swordColliders]
  );

  useLayoutEffect(() => impalements.clearStabs(), [generation, impalements]);

  const counts = useMemo(() => new Uint16Array(blades.length), [blades]);
  const painted = useRef(null);
  const meshes = useMemo(() => blades.map(() => ({ current: null })), [blades]);

  useFrame(({ clock }) => {
    if (ragdoll.pinned && painted.current === sizes) return;
    painted.current = ragdoll.pinned ? sizes : null;
    counts.fill(0);
    const { records } = impalements;
    for (let i = 0; i < records.length; i += 1) {
      const record = records[i];
      const mesh = meshes[record.variant].current;
      const slot = counts[record.variant];
      counts[record.variant] += 1;
      if (mesh && slot < mesh.count) {
        bodyMatrix(ragdoll.bodies[record.segment], m).multiply(record.local);
        const offset = Impalements.thrustOffset(record, clock.elapsedTime);
        if (offset) m.multiply(pullBack.makeTranslation(0, -offset, 0));
        mesh.setMatrixAt(slot, m);
        if (slot === 0) mesh.instanceMatrix.needsUpdate = true;
      }
    }
  });

  return (
    <>
      {ivy && (
        <Ivy
          body={ragdoll.bodies.chest}
          origin={rig.byId.chest.origin}
          phase={phase}
          placements={placements}
        />
      )}
      {blades.map(
        (blade, i) =>
          sizes[i] > 0 && (
            <instancedMesh
              key={`${blade.name}-${sizes[i]}`}
              ref={meshes[i]}
              args={[blade.geometry, blade.material, sizes[i]]}
              castShadow
              receiveShadow
              frustumCulled={false}
            />
          )
      )}
    </>
  );
}

export default memo(ImpaledSwords);
