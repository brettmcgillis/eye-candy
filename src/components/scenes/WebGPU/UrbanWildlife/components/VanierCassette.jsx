import React, { memo, useEffect, useMemo } from 'react';

import {
  LOW_POLY_CASSETTE_TAPE_1_MATERIAL_NAME as MATERIAL,
  LOW_POLY_CASSETTE_TAPE_1_MODEL_PATH as MODEL,
  LOW_POLY_CASSETTE_TAPE_1_NODE_NAME as NODE,
} from '@elements/CassetteTape/LowPolyCassetteTape1';
import useDracoGltf from '@hooks/useDracoGltf';
import { modelFile } from '@utils/appUtils';

import createCassetteLabel from '../utils/cassetteLabel';

const MODEL_SCALE = 0.01;

function VanierCassette(props) {
  const { nodes, materials } = useDracoGltf(modelFile(MODEL));
  const material = useMemo(() => {
    const base = materials[MATERIAL];
    const m = base.clone();
    m.map = createCassetteLabel(base.map.image);
    return m;
  }, [materials]);

  useEffect(
    () => () => {
      material.map.dispose();
      material.dispose();
    },
    [material]
  );

  return (
    <group {...props} dispose={null}>
      <mesh
        geometry={nodes[NODE].geometry}
        material={material}
        scale={MODEL_SCALE}
        castShadow
        receiveShadow
      />
    </group>
  );
}

export default memo(VanierCassette);
