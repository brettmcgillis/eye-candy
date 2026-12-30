import React, {
  memo,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
} from 'react';

import * as THREE from 'three/webgpu';

import {
  fieldFromConfig,
  hasLaneFlow,
  planLaneFlow,
} from '@modules/trucheterieBlob';
import {
  applyFieldToMesh,
  createBlobMaterial,
  createBlobUniforms,
  createLaneTextures,
  disposeLaneTextures,
  fillLaneTextures,
  penGeometry,
  setFlowPlan,
  syncBlobUniforms,
} from '@modules/trucheterieBlobRender';

// Standalone from useTileMesh: the blob field has no motif enum, no retile
// animation and no per-tile background, so it shares no instance attributes
// or uniforms with the square/triangular grids. The mesh/material assembly
// below is shared with the headless TrucheterieCLI renderer through
// @modules/trucheterieBlobRender — see docs/flora-pipeline.md.
// `motion` (createFlowUniforms) draws the field mid-reveal instead: whoever
// passes it drives those uniforms. `onField` reports the seed whose field is on the mesh.
function BlobFieldMesh({ config, motion = null, onField = null, uniforms }) {
  const {
    bgColor,
    blobCanvasSize,
    blobConnectivity,
    blobDesign,
    blobDistribution,
    blobGridShape,
    blobTriangleLayout,
    blobTriangleSplitProbability,
    blobTriangleStartRes,
    blobTriangleMinRes,
    blobTriangleBigTileSize,
    blobGridSize,
    blobHoles,
    blobIrregular,
    blobMeatballs,
    blobMonoColor,
    blobMonochrome,
    blobMotionStagger,
    blobOneFill,
    blobPathsPerUnit,
    blobSeed,
    blobLaneMode,
    blobPalette,
    blobPaletteExact,
    blobPaletteShuffle,
    blobSizeFunction,
    blobStraights,
    blobSymmetry,
    strokeColor,
    paintStyle,
  } = config;

  const meshRef = useRef(null);
  const geometry = useMemo(() => new THREE.PlaneGeometry(1, 1), []);
  useEffect(() => () => geometry.dispose(), [geometry]);

  const field = useMemo(
    () =>
      fieldFromConfig({
        blobCanvasSize,
        blobPathsPerUnit,
        blobConnectivity,
        blobDesign,
        blobDistribution,
        blobGridShape,
        blobTriangleLayout,
        blobTriangleSplitProbability,
        blobTriangleStartRes,
        blobTriangleMinRes,
        blobTriangleBigTileSize,
        blobGridSize,
        blobHoles,
        blobIrregular,
        blobMeatballs,
        blobOneFill,
        blobSeed,
        blobSizeFunction,
        blobStraights,
        blobSymmetry,
      }),
    [
      blobCanvasSize,
      blobPathsPerUnit,
      blobConnectivity,
      blobDesign,
      blobDistribution,
      blobGridShape,
      blobTriangleLayout,
      blobTriangleSplitProbability,
      blobTriangleStartRes,
      blobTriangleMinRes,
      blobTriangleBigTileSize,
      blobGridSize,
      blobHoles,
      blobIrregular,
      blobMeatballs,
      blobOneFill,
      blobSeed,
      blobSizeFunction,
      blobStraights,
      blobSymmetry,
    ]
  );

  const laneTextures = useMemo(() => createLaneTextures(), []);
  useEffect(() => () => disposeLaneTextures(laneTextures), [laneTextures]);

  const laneInfo = useMemo(
    () =>
      fillLaneTextures(laneTextures, field.cells, {
        painting: paintStyle !== 'original',
        exact: blobPaletteExact,
        fallback: bgColor,
        mode: blobLaneMode,
        monoColor: blobMonoColor,
        monochrome: blobMonochrome,
        palette: blobPalette,
        pathDiv: blobPathsPerUnit,
        seed: blobSeed,
        shuffleSeed: blobPaletteShuffle,
      }),
    [
      bgColor,
      paintStyle,
      blobLaneMode,
      blobMonoColor,
      blobMonochrome,
      blobPalette,
      blobPaletteExact,
      blobPaletteShuffle,
      blobPathsPerUnit,
      blobSeed,
      field,
      laneTextures,
    ]
  );

  const uniformsRef = useRef(uniforms ?? null);
  if (!uniformsRef.current) {
    uniformsRef.current = createBlobUniforms(strokeColor);
  }

  useEffect(() => {
    syncBlobUniforms(uniformsRef.current, {
      blobCanvasSize,
      config,
      field,
      laneInfo,
    });
  }, [blobCanvasSize, config, field, laneInfo]);

  const flows = hasLaneFlow(field);
  const material = useMemo(
    () =>
      createBlobMaterial(uniformsRef.current, laneTextures, motion, { flows }),
    [flows, laneTextures, motion]
  );
  useEffect(() => () => material.dispose(), [material]);

  useLayoutEffect(() => {
    if (!motion || !flows) return;
    setFlowPlan(
      motion,
      planLaneFlow(field, {
        pathDiv: blobPathsPerUnit,
        stagger: blobMotionStagger,
      })
    );
  }, [blobMotionStagger, blobPathsPerUnit, field, flows, motion]);

  useLayoutEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const { quadMargin } = penGeometry(
      field.gridSize,
      blobPathsPerUnit,
      field.layout === 'subdivide'
    );
    applyFieldToMesh(mesh, field, quadMargin);
  }, [blobPathsPerUnit, field]);

  useEffect(() => {
    onField?.(blobSeed);
  }, [blobSeed, field, onField]);

  return (
    <instancedMesh
      ref={meshRef}
      args={[geometry, material, Math.max(field.count, 1)]}
      frustumCulled={false}
    />
  );
}

export default memo(BlobFieldMesh);
