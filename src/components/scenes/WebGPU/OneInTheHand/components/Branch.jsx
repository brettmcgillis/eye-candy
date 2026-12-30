/* eslint-disable no-param-reassign */
import React, { memo, useEffect, useMemo, useRef } from 'react';

import { useFrame } from '@react-three/fiber';

import * as THREE from 'three';

import useDracoGltf from '@hooks/useDracoGltf';
import { modelFile } from '@utils/appUtils';

const LOCAL_POS = new THREE.Vector3();

function Branch({
  anchorsRef = null,
  attachToChest = true,
  barkColor = '#9b836d',
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  scale = [0.01, 0.01, 0.01],
}) {
  const anchorGroupRef = useRef();
  const { scene } = useDracoGltf(modelFile('/tree_branch.glb'));

  const { centerOffset, clone, materials } = useMemo(() => {
    const cloned = scene.clone(true);
    const clonedMats = [];
    cloned.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(cloned);
    const center = box.getCenter(new THREE.Vector3());

    cloned.traverse((obj) => {
      if (obj.isMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
        if (obj.material) {
          const mat = obj.material.clone();
          mat.roughness = 0.88;
          mat.metalness = 0.04;
          mat.envMapIntensity = 0.65;
          obj.material = mat;
          clonedMats.push(mat);
        }
      }
    });

    return {
      centerOffset: [-center.x, -center.y, -center.z],
      clone: cloned,
      materials: clonedMats,
    };
  }, [scene]);

  useEffect(() => {
    materials.forEach((mat) => {
      if (mat.color) mat.color.set(barkColor);
      mat.needsUpdate = true;
    });
  }, [barkColor, materials]);

  useEffect(
    () => () => {
      materials.forEach((mat) => mat.dispose());
    },
    [materials]
  );

  useFrame(() => {
    const group = anchorGroupRef.current;
    if (!group) return;

    if (attachToChest && anchorsRef?.current?.ready) {
      group.position.copy(anchorsRef.current.chestPos);
      group.quaternion.copy(anchorsRef.current.chestQuat);
    } else {
      LOCAL_POS.set(0, 0, 0);
      group.position.copy(LOCAL_POS);
      group.quaternion.identity();
    }
  }, -1);

  return (
    <group ref={anchorGroupRef} dispose={null}>
      <group position={position} rotation={rotation} scale={scale}>
        <group position={centerOffset}>
          <primitive object={clone} />
        </group>
      </group>
    </group>
  );
}

export default memo(Branch);

useDracoGltf.preload(modelFile('/tree_branch.glb'));
