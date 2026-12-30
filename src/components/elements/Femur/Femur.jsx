import React, { useEffect, useMemo } from 'react';

import { useGLTF } from '@react-three/drei';

import { BufferGeometry } from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

import useMaterialVariants from '@hooks/useMaterialVariants';
import { modelFile } from '@utils/appUtils';

const FEMUR_MODEL_PATH = modelFile('femur.glb');

export default function Femur({
  weld = false,
  geometryTransform = null,
  materialTransform = null,
  ...props
}) {
  const { nodes, materials: sourceMaterials } = useGLTF(FEMUR_MODEL_PATH);
  const source = nodes.Femur.geometry;
  const geometry = useMemo(() => {
    if (geometryTransform) return geometryTransform(source);
    if (!weld) return source;
    // Split normals pull coincident vertices apart under displacement.
    const scan = new BufferGeometry();
    scan.setAttribute('position', source.attributes.position);
    const joined = mergeVertices(scan, 1e-5);
    const remap = joined.index.array;
    const index = source.index.clone();
    for (let i = 0; i < index.count; i += 1) {
      index.array[i] = remap[index.array[i]];
    }
    joined.setIndex(index);
    joined.computeVertexNormals();
    return joined;
  }, [geometryTransform, source, weld]);
  useEffect(
    () => () => {
      if (geometry !== source) geometry.dispose();
    },
    [geometry, source]
  );
  const materials = useMaterialVariants(sourceMaterials, materialTransform);
  return (
    <group {...props} dispose={null}>
      <mesh
        castShadow
        receiveShadow
        geometry={geometry}
        material={materials.material_0}
      />
    </group>
  );
}

export function Model(props) {
  return <Femur {...props} />;
}

useGLTF.preload(FEMUR_MODEL_PATH);
