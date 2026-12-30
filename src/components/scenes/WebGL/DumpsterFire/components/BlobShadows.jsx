import React, { memo, useEffect, useMemo, useRef } from 'react';

import { useFrame } from '@react-three/fiber';

import * as THREE from 'three';

const HIDDEN_MATRIX = new THREE.Matrix4()
  .makeScale(0, 0, 0)
  .setPosition(0, -9999, 0);
const workMatrix = new THREE.Matrix4();
const workPosition = new THREE.Vector3();
const workScale = new THREE.Vector3();
const FLAT_QUAT = new THREE.Quaternion().setFromEuler(
  new THREE.Euler(-Math.PI / 2, 0, 0)
);

function createBlobTexture() {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(
    size / 2,
    size / 2,
    size * 0.08,
    size / 2,
    size / 2,
    size * 0.48
  );
  grad.addColorStop(0, 'rgba(6, 10, 26, 0.72)');
  grad.addColorStop(0.62, 'rgba(6, 10, 26, 0.45)');
  grad.addColorStop(1, 'rgba(6, 10, 26, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  return texture;
}

/**
 * Pooled N64-style drop/blob shadows projected flat onto the ground plane
 * beneath airborne props. Single draw call, zero per-frame allocations.
 */
export default memo(function BlobShadows({
  capacity = 24,
  groundY = 0.03,
  sample,
}) {
  const meshRef = useRef(null);
  const activeCountRef = useRef(0);
  const texture = useMemo(() => createBlobTexture(), []);

  useEffect(() => () => texture.dispose(), [texture]);

  useEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    for (let i = 0; i < capacity; i += 1) {
      mesh.setMatrixAt(i, HIDDEN_MATRIX);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }, [capacity]);

  useFrame(() => {
    const mesh = meshRef.current;
    if (!mesh || !sample) return;

    let cursor = 0;
    const write = (x, y, z, radius = 0.55) => {
      if (cursor >= capacity) return;
      const height = Math.max(0, y - groundY);
      const s = radius * THREE.MathUtils.clamp(1 - height * 0.07, 0.34, 1.0);
      workPosition.set(x, groundY, z);
      workScale.set(s, s, 1);
      workMatrix.compose(workPosition, FLAT_QUAT, workScale);
      mesh.setMatrixAt(cursor, workMatrix);
      cursor += 1;
    };

    sample(write);

    const prevCount = activeCountRef.current;
    for (let i = cursor; i < prevCount; i += 1) {
      mesh.setMatrixAt(i, HIDDEN_MATRIX);
    }

    if (cursor > 0 || prevCount > 0) {
      mesh.instanceMatrix.needsUpdate = true;
    }
    activeCountRef.current = cursor;
  });

  return (
    <instancedMesh
      ref={meshRef}
      args={[undefined, undefined, capacity]}
      frustumCulled={false}
      renderOrder={2}
    >
      <planeGeometry args={[1, 1]} />
      <meshBasicMaterial
        map={texture}
        transparent
        depthWrite={false}
        polygonOffset
        polygonOffsetFactor={-1}
      />
    </instancedMesh>
  );
});
