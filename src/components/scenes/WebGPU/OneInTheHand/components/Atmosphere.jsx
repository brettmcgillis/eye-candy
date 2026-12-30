import React, { memo, useEffect, useMemo, useRef } from 'react';

import { useFrame } from '@react-three/fiber';

import * as THREE from 'three';

import { StudioEnvironment } from '@modules/renderStage';

const MOTE_COUNT = 72;
const DUMMY = new THREE.Object3D();

function seededUnit(i, salt) {
  const s = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

const DustMotes = memo(function DustMotes({
  color = '#ffdfb8',
  opacity = 0.28,
  visible = true,
}) {
  const meshRef = useRef();

  const { geometry, material, seeds } = useMemo(() => {
    const geom = new THREE.SphereGeometry(0.0022, 6, 6);
    const mat = new THREE.MeshBasicMaterial({
      blending: THREE.AdditiveBlending,
      color,
      depthWrite: false,
      opacity,
      transparent: true,
    });
    const list = Array.from({ length: MOTE_COUNT }, (_, i) => ({
      angle: seededUnit(i, 1) * Math.PI * 2,
      phase: seededUnit(i, 2) * Math.PI * 2,
      radius: 0.42 + seededUnit(i, 3) * 0.95,
      scale: 0.4 + seededUnit(i, 4) * 0.9,
      sway: 0.02 + seededUnit(i, 5) * 0.045,
      yBase: 1.05 + seededUnit(i, 6) * 0.95,
    }));
    return { geometry: geom, material: mat, seeds: list };
  }, []);

  useEffect(() => {
    material.color.set(color);
    material.opacity = opacity;
    material.needsUpdate = true;
  }, [color, material, opacity]);

  useEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
    },
    [geometry, material]
  );

  useFrame((state) => {
    const mesh = meshRef.current;
    if (!mesh || !visible) return;

    const t = state.clock.elapsedTime;
    const loop = (t * Math.PI * 2) / 12;

    for (let i = 0; i < seeds.length; i += 1) {
      const m = seeds[i];
      const ang = m.angle + Math.sin(loop + m.phase) * 0.12;
      const x = Math.cos(ang) * m.radius;
      // Keep motes behind/around the subject, never floating close to camera lens
      const z = Math.sin(ang) * m.radius * 0.55 - 0.15;
      const y = m.yBase + Math.sin(loop + m.phase * 1.3) * m.sway;
      const twinkle = 0.55 + 0.45 * Math.sin(loop * 2 + m.phase * 2.1);

      DUMMY.position.set(x, y, z);
      DUMMY.scale.setScalar(m.scale * twinkle);
      DUMMY.updateMatrix();
      mesh.setMatrixAt(i, DUMMY.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });

  if (!visible) return null;

  return (
    <instancedMesh
      ref={meshRef}
      args={[geometry, material, MOTE_COUNT]}
      frustumCulled={false}
    />
  );
});

const GradientBackdrop = memo(function GradientBackdrop({
  bottomColor = '#070709',
  topColor = '#17141a',
}) {
  const { geometry, material } = useMemo(() => {
    const geom = new THREE.SphereGeometry(18, 32, 24);
    const pos = geom.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    geom.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const mat = new THREE.MeshBasicMaterial({
      depthWrite: false,
      fog: false,
      side: THREE.BackSide,
      vertexColors: true,
    });
    return { geometry: geom, material: mat };
  }, []);

  useEffect(() => {
    const pos = geometry.attributes.position;
    const col = geometry.attributes.color;
    const top = new THREE.Color(topColor);
    const bottom = new THREE.Color(bottomColor);
    const c = new THREE.Color();

    for (let i = 0; i < pos.count; i += 1) {
      const ny = THREE.MathUtils.clamp((pos.getY(i) / 18 + 0.45) / 1.15, 0, 1);
      c.copy(bottom).lerp(top, ny * ny);
      col.setXYZ(i, c.r, c.g, c.b);
    }
    col.needsUpdate = true;
  }, [bottomColor, geometry, topColor]);

  useEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
    },
    [geometry, material]
  );

  return (
    <mesh
      geometry={geometry}
      material={material}
      position={[0, 1.4, 0]}
      renderOrder={-10}
    />
  );
});

function Atmosphere({
  backdropTopColor = '#1c1820',
  backgroundColor = '#08070a',
  dustColor = '#ffe0b8',
  dustOpacity = 0.45,
  dustVisible = true,
  envIntensity = 0.28,
  envRotation = 0.4,
  fogColor = '#09080b',
  fogFar = 10,
  fogNear = 2.6,
}) {
  return (
    <>
      <color attach="background" args={[backgroundColor]} />
      <fog attach="fog" args={[fogColor, fogNear, fogFar]} />
      <StudioEnvironment intensity={envIntensity} rotationY={envRotation} />
      <GradientBackdrop
        bottomColor={backgroundColor}
        topColor={backdropTopColor}
      />
      <DustMotes
        color={dustColor}
        opacity={dustOpacity}
        visible={dustVisible}
      />
    </>
  );
}

export default memo(Atmosphere);
