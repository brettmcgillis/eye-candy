import React, { memo, useEffect, useMemo, useRef } from 'react';

import { useFrame } from '@react-three/fiber';

import * as THREE from 'three';

const POOL_SIZE = 56;
const GRAVITY = -14;
const HIDDEN_MATRIX = new THREE.Matrix4()
  .makeScale(0, 0, 0)
  .setPosition(0, -9999, 0);

const workMatrix = new THREE.Matrix4();
const workPos = new THREE.Vector3();
const workScale = new THREE.Vector3();
const workQuat = new THREE.Quaternion();
const spinQuat = new THREE.Quaternion();
const workColor = new THREE.Color();
const Z_AXIS = new THREE.Vector3(0, 0, 1);

let activeSpawner = null;
let lastBurstAt = 0;

/**
 * Emit a chunky N64-style burst of 5-pointed hit stars at world coordinates.
 * No-ops cleanly outside arcade modes (when HitStars is not mounted).
 */
export function emitHitBurst(
  x,
  y,
  z,
  { color = '#ffda39', count = 6, speed = 4.2, rumble = false } = {}
) {
  if (!activeSpawner) return;
  const now = performance.now();
  if (now - lastBurstAt < 45) return;
  lastBurstAt = now;
  activeSpawner(x, y, z, color, count, speed);
  if (rumble && typeof navigator !== 'undefined' && navigator.vibrate) {
    navigator.vibrate(14);
  }
}

function createStarTexture() {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const cx = size / 2;
  const cy = size / 2;
  const outer = size * 0.44;
  const inner = size * 0.2;

  ctx.beginPath();
  for (let i = 0; i < 10; i += 1) {
    const r = i % 2 === 0 ? outer : inner;
    const angle = (i * Math.PI) / 5 - Math.PI / 2;
    const px = cx + Math.cos(angle) * r;
    const py = cy + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#0c1228';
  ctx.stroke();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Pooled billboarded N64 impact star bursts. Single draw call, zero per-frame
 * allocations, mounted only during DumpsterFire64 arcade rounds.
 */
export default memo(function HitStars() {
  const meshRef = useRef(null);
  const texture = useMemo(() => createStarTexture(), []);
  const slots = useMemo(
    () =>
      Array.from({ length: POOL_SIZE }, () => ({
        life: 0,
        maxLife: 0.42,
        x: 0,
        y: -9999,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        rot: 0,
        vrot: 0,
        size: 0.4,
      })),
    []
  );
  const cursorRef = useRef(0);
  const hadActiveRef = useRef(false);

  useEffect(() => () => texture.dispose(), [texture]);

  useEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return undefined;

    for (let i = 0; i < POOL_SIZE; i += 1) {
      mesh.setMatrixAt(i, HIDDEN_MATRIX);
      mesh.setColorAt(i, workColor.set('#ffda39'));
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;

    activeSpawner = (x, y, z, color, count, speed) => {
      workColor.set(color);
      for (let i = 0; i < count; i += 1) {
        const idx = cursorRef.current;
        cursorRef.current = (cursorRef.current + 1) % POOL_SIZE;
        const slot = slots[idx];
        const theta = (i / count) * Math.PI * 2 + Math.random() * 0.5;
        const lift = 0.5 + Math.random() * 0.85;
        const mag = speed * (0.65 + Math.random() * 0.55);
        slot.life = 0.34 + Math.random() * 0.16;
        slot.maxLife = slot.life;
        slot.x = x;
        slot.y = y;
        slot.z = z;
        slot.vx = Math.cos(theta) * mag;
        slot.vy = lift * mag;
        slot.vz = Math.sin(theta) * mag;
        slot.rot = Math.random() * Math.PI * 2;
        slot.vrot = (Math.random() - 0.5) * 14;
        slot.size = 0.34 + Math.random() * 0.24;
        mesh.setColorAt(idx, workColor);
      }
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    };

    return () => {
      activeSpawner = null;
    };
  }, [slots]);

  useFrame((state, delta) => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const dt = Math.min(delta, 0.05);
    const camQuat = state.camera.quaternion;

    let anyActive = false;
    for (let i = 0; i < POOL_SIZE; i += 1) {
      const slot = slots[i];
      if (slot.life <= 0) {
        if (hadActiveRef.current) mesh.setMatrixAt(i, HIDDEN_MATRIX);
      } else {
        anyActive = true;
        slot.life -= dt;
        if (slot.life <= 0) {
          mesh.setMatrixAt(i, HIDDEN_MATRIX);
        } else {
          slot.vy += GRAVITY * dt;
          slot.x += slot.vx * dt;
          slot.y += slot.vy * dt;
          slot.z += slot.vz * dt;
          slot.rot += slot.vrot * dt;

          const t = slot.life / slot.maxLife;
          const s = slot.size * Math.min(1, t * 1.8);
          workPos.set(slot.x, slot.y, slot.z);
          workScale.set(s, s, 1);
          spinQuat.setFromAxisAngle(Z_AXIS, slot.rot);
          workQuat.copy(camQuat).multiply(spinQuat);
          workMatrix.compose(workPos, workQuat, workScale);
          mesh.setMatrixAt(i, workMatrix);
        }
      }
    }

    if (anyActive || hadActiveRef.current) {
      mesh.instanceMatrix.needsUpdate = true;
    }
    hadActiveRef.current = anyActive;
  });

  return (
    <instancedMesh
      ref={meshRef}
      args={[undefined, undefined, POOL_SIZE]}
      frustumCulled={false}
      renderOrder={6}
    >
      <planeGeometry args={[1, 1]} />
      <meshBasicMaterial
        map={texture}
        transparent
        alphaTest={0.2}
        depthWrite={false}
        toneMapped={false}
      />
    </instancedMesh>
  );
});
