/* eslint-disable no-underscore-dangle */
import React from 'react';

import { useAnimations, useGLTF } from '@react-three/drei';
import { useGraph } from '@react-three/fiber';

import { SkeletonUtils } from 'three-stdlib';

import { modelFile } from '../../../utils/appUtils';

export default function BlackRat(props) {
  const group = React.useRef();
  const { scene, animations } = useGLTF(modelFile('black_rat.glb'));
  const clone = React.useMemo(() => SkeletonUtils.clone(scene), [scene]);
  const { nodes, materials } = useGraph(clone);
  const { actions } = useAnimations(animations, group);
  return (
    <group ref={group} {...props} dispose={null}>
      <group name="Sketchfab_Scene">
        <primitive object={nodes._rootJoint} />
        <skinnedMesh
          name="Object_367"
          geometry={nodes.Object_367.geometry}
          material={materials.blackrat_fur}
          skeleton={nodes.Object_367.skeleton}
          rotation={[-Math.PI / 2, 0, 0]}
          scale={10.325}
        />
        <skinnedMesh
          name="Object_369"
          geometry={nodes.Object_369.geometry}
          material={materials.blackrat_eyes}
          skeleton={nodes.Object_369.skeleton}
          rotation={[-Math.PI / 2, 0, 0]}
          scale={10.325}
        />
        <skinnedMesh
          name="Object_370"
          geometry={nodes.Object_370.geometry}
          material={materials.blackrat_body}
          skeleton={nodes.Object_370.skeleton}
          rotation={[-Math.PI / 2, 0, 0]}
          scale={10.325}
        />
      </group>
    </group>
  );
}

useGLTF.preload(modelFile('black_rat.glb'));
