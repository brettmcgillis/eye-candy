/* eslint-disable no-param-reassign */
import React, { memo, useEffect, useMemo, useRef } from 'react';

import { useFrame } from '@react-three/fiber';

import * as THREE from 'three';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

import useDracoGltf from '@hooks/useDracoGltf';
import { modelFile } from '@utils/appUtils';

import { BIRD_SPECIES, resolveBirdClip } from '../utils/birds';

Object.values(BIRD_SPECIES).forEach((spec) =>
  useDracoGltf.preload(modelFile(spec.file))
);

function Bird({
  anchor = 'chest',
  anchorsRef = null,
  animationName = 'auto',
  animationSpeed = 1,
  color = '#ffffff',
  model = 'robin',
  phaseOffset = 0,
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  scale = 1,
}) {
  const anchorGroupRef = useRef();
  const motionGroupRef = useRef();
  const lastElapsedRef = useRef(null);

  const spec = BIRD_SPECIES[model] || BIRD_SPECIES.robin;
  const { animations, scene } = useDracoGltf(modelFile(spec.file));

  const { clone, materials } = useMemo(() => {
    const cloned = SkeletonUtils.clone(scene);
    const clonedMats = [];
    cloned.traverse((obj) => {
      if (obj.isMesh || obj.isSkinnedMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
        obj.frustumCulled = false;
        if (obj.material) {
          const mat = obj.material.clone();
          mat.envMapIntensity = 0.95;
          obj.material = mat;
          clonedMats.push(mat);
        }
      }
    });
    return { clone: cloned, materials: clonedMats };
  }, [scene]);

  useEffect(() => {
    materials.forEach((mat) => {
      if (mat.color) mat.color.set(color || '#ffffff');
      mat.needsUpdate = true;
    });
  }, [color, materials]);

  useEffect(
    () => () => {
      materials.forEach((mat) => mat.dispose());
    },
    [materials]
  );

  const mixer = useMemo(() => new THREE.AnimationMixer(clone), [clone]);
  const activeClipName = useMemo(
    () => resolveBirdClip(model, animationName, animations),
    [animationName, animations, model]
  );

  useEffect(() => {
    mixer.stopAllAction();
    const clip = activeClipName
      ? animations.find((a) => a.name === activeClipName)
      : animations[0];

    if (!clip) return undefined;

    const action = mixer.clipAction(clip);
    action.reset().play();
    if (clip.duration > 0) {
      action.time = phaseOffset % clip.duration;
    }
    mixer.update(0);
    lastElapsedRef.current = null;

    return () => {
      action.stop();
    };
  }, [activeClipName, animations, mixer, phaseOffset]);

  useEffect(
    () => () => {
      mixer.stopAllAction();
      mixer.uncacheRoot(clone);
    },
    [clone, mixer]
  );

  useFrame((state, delta) => {
    const elapsed = state.clock.elapsedTime;
    const prev = lastElapsedRef.current;
    const dt =
      prev === null ? Math.min(delta, 0.05) : Math.max(0, elapsed - prev);
    lastElapsedRef.current = elapsed;

    mixer.update(dt * animationSpeed);

    const anchorGroup = anchorGroupRef.current;
    if (anchorGroup) {
      if (anchor === 'finger' && anchorsRef?.current?.ready) {
        anchorGroup.position.copy(anchorsRef.current.fingerPos);
        anchorGroup.quaternion.identity();
      } else if (anchor === 'chest' && anchorsRef?.current?.ready) {
        anchorGroup.position.copy(anchorsRef.current.chestPos);
        anchorGroup.quaternion.copy(anchorsRef.current.chestQuat);
      } else {
        anchorGroup.position.set(0, 0, 0);
        anchorGroup.quaternion.identity();
      }
    }

    const motionGroup = motionGroupRef.current;
    if (motionGroup) {
      const p = ((elapsed + phaseOffset) * Math.PI * 2) / 6;
      motionGroup.rotation.x = Math.sin(p) * 0.032;
      motionGroup.rotation.z = Math.sin(p * 0.5 + 1.1) * 0.024;
    }
  }, -1);

  return (
    <group ref={anchorGroupRef} dispose={null}>
      <group position={position} rotation={rotation} scale={scale}>
        <group ref={motionGroupRef} rotation={[0, spec.baseRotationY, 0]}>
          <group scale={spec.baseScale}>
            <group position={spec.footOffset}>
              <primitive object={clone} />
            </group>
          </group>
        </group>
      </group>
    </group>
  );
}

export default memo(Bird);
