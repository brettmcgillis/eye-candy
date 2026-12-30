import { useEffect, useLayoutEffect, useMemo } from 'react';

import { op, sd } from 'claymation/kit';
import * as THREE from 'three';

import useDracoGltf from '@hooks/useDracoGltf';
import { sculptClay } from '@modules/claymation';
import { BLOCK_SIZE } from '@modules/dumpsterFire';
import { modelFile } from '@utils/appUtils';
import bakeInstancedGeometry from '@utils/instancedGeometry';

export const CINDERBLOCK_ASSETS = Object.freeze([
  { filePath: modelFile('/cinderblock1.glb'), geometryKey: 'cinderblock1' },
  { filePath: modelFile('/cinderblock2.glb'), geometryKey: 'cinderblock2' },
  { filePath: modelFile('/cinderblock3.glb'), geometryKey: 'cinderblock3' },
  { filePath: modelFile('/cinderblock4.glb'), geometryKey: 'cinderblock4' },
]);

const SOURCE_GEOMETRY_TRANSFORM = Object.freeze({
  rotation: [Math.PI, 0, 0],
  scale: 0.01,
});

function centeredTo(geometry, [sx, sy, sz]) {
  geometry.computeBoundingBox();
  const size = new THREE.Vector3();
  geometry.boundingBox.getSize(size);
  const scaled = bakeInstancedGeometry(geometry, [
    { scale: [sx / size.x, sy / size.y, sz / size.z] },
  ]);
  const center = new THREE.Vector3();
  scaled.boundingBox.getCenter(center);
  return bakeInstancedGeometry(scaled, [
    { position: [-center.x, -center.y, -center.z] },
  ]);
}

function clayBrick() {
  const [w, h, d] = BLOCK_SIZE;
  const solid = sd.box(0, 0, 0, w / 2, h / 2, d / 2, 0.075);
  const hole = (x) => sd.box(x, 0, 0, 0.14, 0.42, 0.135, 0.05);
  const shape = op.carve(0.038, solid, op.union(hole(-0.22), hole(0.22)));
  const raw = sculptClay(
    shape,
    [-0.56, -0.34, -0.34, 0.56, 0.34, 0.34],
    14,
    0.012
  );
  const geometry = centeredTo(raw, BLOCK_SIZE);
  raw.dispose();
  return geometry;
}

// The four cinderblock GLBs as centred geometries, every one scaled to
// @modules/dumpsterFire's BLOCK_SIZE, each with its own material clone
// tinted in place (a colour change never rebuilds the wall).
export default function useCinderblocks(tintColor, clayLook = false) {
  const gltfs = [
    useDracoGltf(CINDERBLOCK_ASSETS[0].filePath),
    useDracoGltf(CINDERBLOCK_ASSETS[1].filePath),
    useDracoGltf(CINDERBLOCK_ASSETS[2].filePath),
    useDracoGltf(CINDERBLOCK_ASSETS[3].filePath),
  ];

  const brick = useMemo(() => (clayLook ? clayBrick() : null), [clayLook]);
  useEffect(() => () => brick?.dispose(), [brick]);
  const variants = useMemo(
    () =>
      CINDERBLOCK_ASSETS.map((asset, index) => ({
        geometry:
          brick ??
          centeredTo(
            bakeInstancedGeometry(
              gltfs[index].nodes[asset.geometryKey].geometry,
              [SOURCE_GEOMETRY_TRANSFORM]
            ),
            BLOCK_SIZE
          ),
        index,
        material: brick
          ? new THREE.MeshStandardMaterial({ vertexColors: true })
          : gltfs[index].materials.cinder_block_mat.clone(),
      })),
    [brick, ...gltfs]
  );

  useEffect(
    () => () =>
      variants.forEach((v) => {
        v.material.dispose();
        if (!brick) v.geometry.dispose();
      }),
    [variants, brick]
  );
  useLayoutEffect(() => {
    variants.forEach((variant) => variant.material.color?.set(tintColor));
  }, [variants, tintColor]);

  return variants;
}

CINDERBLOCK_ASSETS.forEach((asset) => useDracoGltf.preload(asset.filePath));
