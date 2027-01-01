import React, { memo, useEffect, useMemo, useRef } from 'react';

import { useFrame } from '@react-three/fiber';

import * as THREE from 'three/webgpu';

import useBoneCatalog from '../utils/boneCatalog';
import { BONE_KINDS } from '../utils/boneLayout';
import {
  createBoneMaterial,
  createBoneUniforms,
  createEnamelMaterial,
} from '../utils/boneMaterial';
import { growScaleFactor, stepBoneMotion } from '../utils/boneMotion';

const POOL_CAPS = {
  femur: 420,
  tibia: 320,
  humerus: 240,
  ribL: 260,
  ribR: 260,
  vertebra: 340,
  pelvis: 180,
  sacrum: 140,
  skull: 96,
  jaw: 140,
  skeletalHand: 160,
  molar: 320,
  toothRow: 220,
};

const TOOTH_KINDS = new Set(['molar', 'toothRow']);

// Pre-allocated scratch transforms reused every frame (zero GC churn).
const SCRATCH_POS = new THREE.Vector3();
const SCRATCH_EULER = new THREE.Euler();
const SCRATCH_QUAT = new THREE.Quaternion();
const SCRATCH_SCALE = new THREE.Vector3();
const SCRATCH_MAT = new THREE.Matrix4();

function BoneField({
  agedColor,
  boneAge,
  boneGrease,
  bonePorosity,
  creviceColor,
  ivoryColor,
  motionStateRef,
  needsFlushRef,
  onPlaySlideTick,
  playing,
  slideSpeed,
}) {
  const catalog = useBoneCatalog();
  const uniforms = useMemo(() => createBoneUniforms(), []);
  const boneMaterial = useMemo(() => createBoneMaterial(uniforms), [uniforms]);
  const enamelMaterial = useMemo(
    () => createEnamelMaterial(uniforms),
    [uniforms]
  );

  const meshRefs = useRef({});
  const metaAttrs = useMemo(() => {
    const map = {};
    BONE_KINDS.forEach((kind) => {
      const cap = POOL_CAPS[kind];
      map[kind] = new THREE.InstancedBufferAttribute(
        new Float32Array(cap * 4),
        4
      );
      map[kind].setUsage(THREE.DynamicDrawUsage);
    });
    return map;
  }, []);

  const poolGeometries = useMemo(() => {
    const map = {};
    BONE_KINDS.forEach((kind) => {
      const geo = catalog[kind].clone();
      geo.setAttribute('aBoneMeta', metaAttrs[kind]);
      map[kind] = geo;
    });
    return map;
  }, [catalog, metaAttrs]);

  const countsRef = useRef(Object.fromEntries(BONE_KINDS.map((k) => [k, 0])));

  useEffect(() => {
    uniforms.ivoryColor.value.set(ivoryColor);
    uniforms.agedColor.value.set(agedColor);
    uniforms.creviceColor.value.set(creviceColor);
    uniforms.boneAge.value = boneAge;
    uniforms.boneGrease.value = boneGrease;
    uniforms.bonePorosity.value = bonePorosity;
  }, [
    agedColor,
    boneAge,
    boneGrease,
    bonePorosity,
    creviceColor,
    ivoryColor,
    uniforms,
  ]);

  useEffect(
    () => () => {
      Object.values(poolGeometries).forEach((geo) => geo.dispose());
      boneMaterial.dispose();
      enamelMaterial.dispose();
    },
    [boneMaterial, enamelMaterial, poolGeometries]
  );

  useFrame((_, delta) => {
    if (playing && onPlaySlideTick) {
      onPlaySlideTick(delta, slideSpeed);
    }

    const flushRef = needsFlushRef;
    const motion = motionStateRef.current;
    const moved = stepBoneMotion(motion, delta);
    if (!moved && !flushRef.current) return;
    flushRef.current = false;

    const counts = countsRef.current;
    for (let i = 0; i < BONE_KINDS.length; i += 1) {
      counts[BONE_KINDS[i]] = 0;
    }

    motion.live.forEach((b) => {
      const mesh = meshRefs.current[b.kind];
      if (!mesh) return;
      const cap = POOL_CAPS[b.kind];
      const idx = counts[b.kind];
      if (idx >= cap) return;

      const gScale = growScaleFactor(b.grow, b.leaving);
      SCRATCH_POS.set(b.x, b.y, b.z);
      SCRATCH_EULER.set(b.rx, b.ry, b.rz);
      SCRATCH_QUAT.setFromEuler(SCRATCH_EULER);
      SCRATCH_SCALE.set(b.sx * gScale, b.sy * gScale, b.sz * gScale);
      SCRATCH_MAT.compose(SCRATCH_POS, SCRATCH_QUAT, SCRATCH_SCALE);
      mesh.setMatrixAt(idx, SCRATCH_MAT);

      const meta = metaAttrs[b.kind].array;
      const off = idx * 4;
      meta[off] = b.age;
      meta[off + 1] = b.grime;
      meta[off + 2] = b.seed;
      meta[off + 3] = 0;

      counts[b.kind] = idx + 1;
    });

    for (let i = 0; i < BONE_KINDS.length; i += 1) {
      const kind = BONE_KINDS[i];
      const mesh = meshRefs.current[kind];
      if (mesh) {
        mesh.count = counts[kind];
        mesh.instanceMatrix.needsUpdate = true;
        metaAttrs[kind].needsUpdate = true;
      }
    }
  });

  return (
    <group>
      {BONE_KINDS.map((kind) => (
        <instancedMesh
          key={kind}
          ref={(el) => {
            meshRefs.current[kind] = el;
          }}
          args={[
            poolGeometries[kind],
            TOOTH_KINDS.has(kind) ? enamelMaterial : boneMaterial,
            POOL_CAPS[kind],
          ]}
          castShadow
          receiveShadow
          frustumCulled={false}
        />
      ))}
    </group>
  );
}

export default memo(BoneField);
