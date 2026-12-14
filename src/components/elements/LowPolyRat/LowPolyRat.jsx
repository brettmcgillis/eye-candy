import React from 'react';

import { useGLTF } from '@react-three/drei';

import { modelFile } from '../../../utils/appUtils';

export default function LowPolyRat(props) {
  const { nodes, materials } = useGLTF(modelFile('low_poly_rat.glb'));
  return (
    <group {...props} dispose={null}>
      <mesh
        castShadow
        receiveShadow
        geometry={nodes.rat1_pCylinder24_lambert1_0.geometry}
        material={materials.lambert1}
        scale={0.01}
      />
    </group>
  );
}

useGLTF.preload(modelFile('low_poly_rat.glb'));
