/* eslint-disable no-param-reassign */
import React, { memo, useEffect, useMemo, useRef } from 'react';

import { useFrame } from '@react-three/fiber';

import * as THREE from 'three';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

import useDracoGltf from '@hooks/useDracoGltf';
import { modelFile } from '@utils/appUtils';

import { applySkeletonPose, captureRestRotations } from '../utils/skeletonPose';

const SCRATCH_P2 = new THREE.Vector3();
const SCRATCH_P3 = new THREE.Vector3();
const SCRATCH_CHEST_POS = new THREE.Vector3();
const SCRATCH_CHEST_QUAT = new THREE.Quaternion();
const SCRATCH_CHEST_SCALE = new THREE.Vector3();

function SceneSkeleton({
  anchorsRef = null,
  boneRoughness = 0.62,
  boneTint = '#efe4d2',
  motionScale = 1,
  pose = 'one_in_the_hand',
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  scale = 0.1,
}) {
  const groupRef = useRef();
  const { scene } = useDracoGltf(modelFile('/male_skeleton.glb'));

  const { bones, clone, materials, rest } = useMemo(() => {
    const cloned = SkeletonUtils.clone(scene);
    const boneMap = {};
    const clonedMaterials = [];

    cloned.traverse((obj) => {
      if (obj.isBone) {
        boneMap[obj.name] = obj;
      }
      if (obj.isMesh || obj.isSkinnedMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
        obj.frustumCulled = false;
        if (obj.material) {
          const mat = obj.material.clone();
          mat.envMapIntensity = 0.75;
          obj.material = mat;
          clonedMaterials.push(mat);
        }
      }
    });

    return {
      bones: boneMap,
      clone: cloned,
      materials: clonedMaterials,
      rest: captureRestRotations(cloned),
    };
  }, [scene]);

  useEffect(() => {
    materials.forEach((mat) => {
      if (mat.color) mat.color.set(boneTint);
      if (typeof mat.roughness === 'number') mat.roughness = boneRoughness;
      mat.needsUpdate = true;
    });
  }, [boneRoughness, boneTint, materials]);

  useEffect(
    () => () => {
      materials.forEach((mat) => mat.dispose());
    },
    [materials]
  );

  // Run before Bird/Branch frame updates so anchors reflect the current frame's pose.
  useFrame((state) => {
    const elapsed = state.clock.elapsedTime;
    applySkeletonPose(bones, rest, pose, elapsed, motionScale);

    if (!groupRef.current || !anchorsRef) return;

    groupRef.current.updateMatrixWorld(true);

    const chestBone = bones.chest_04;
    if (chestBone) {
      chestBone.matrixWorld.decompose(
        SCRATCH_CHEST_POS,
        SCRATCH_CHEST_QUAT,
        SCRATCH_CHEST_SCALE
      );
      anchorsRef.current.chestPos.copy(SCRATCH_CHEST_POS);
      anchorsRef.current.chestQuat.copy(SCRATCH_CHEST_QUAT);
    }

    const idx2 = bones.rIndex2_026;
    const idx3 = bones.rIndex3_027;
    if (idx2 && idx3) {
      idx2.getWorldPosition(SCRATCH_P2);
      idx3.getWorldPosition(SCRATCH_P3);
      anchorsRef.current.fingerPos.copy(SCRATCH_P2).lerp(SCRATCH_P3, 0.42);
      anchorsRef.current.fingerPos.y += 0.002;
    }

    anchorsRef.current.ready = true;
  }, -2);

  return (
    <group
      ref={groupRef}
      dispose={null}
      position={position}
      rotation={rotation}
      scale={scale}
    >
      <primitive object={clone} />
    </group>
  );
}

export default memo(SceneSkeleton);

useDracoGltf.preload(modelFile('/male_skeleton.glb'));
