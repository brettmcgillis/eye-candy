/* eslint-disable react/no-array-index-key */
import React, { useEffect, useLayoutEffect, useMemo, useRef } from 'react';

import { useFrame } from '@react-three/fiber';

import * as THREE from 'three';

function stepColorIndex(index, count, direction, step) {
  if (!count || direction === 'off' || !step) return index;
  const shift = direction === 'inward' ? step : -step;
  return (((index + shift) % count) + count) % count;
}

function Ring({
  innerRadius = 1,
  outerRadius = 2,
  color = 'black',
  metallic = false,
  paintSeed = 0,
  materialTransform = null,
  onMaterialRef = null,
  ...props
}) {
  const metalness = metallic ? 1 : 0;
  const roughness = metallic ? 0.3 : 1;

  const material = useMemo(() => {
    if (!materialTransform) return null;
    const original = new THREE.MeshStandardMaterial({
      color,
      metalness,
      roughness,
      side: THREE.DoubleSide,
    });
    const transformed = materialTransform(original, paintSeed);
    original.dispose();
    return transformed;
  }, [color, metalness, roughness, materialTransform, paintSeed]);
  useEffect(() => () => material?.dispose(), [material]);

  useLayoutEffect(() => {
    if (material && onMaterialRef) onMaterialRef(material);
  }, [material, onMaterialRef]);

  return (
    <mesh {...props}>
      <ringGeometry args={[innerRadius, outerRadius, 150]} />
      {material ? (
        <primitive object={material} attach="material" />
      ) : (
        <meshStandardMaterial
          ref={onMaterialRef}
          color={color}
          roughness={roughness}
          metalness={metalness}
          side={THREE.DoubleSide}
        />
      )}
    </mesh>
  );
}

export default function Halo({
  innerRadius,
  rings,
  materialTransform = null,
  colorStep = 'off',
  colorStepSpeed = 4,
  ...props
}) {
  const materialRefs = useRef([]);
  const lastStep = useRef(-1);
  const baseColors = useMemo(
    () => rings.map((ring) => new THREE.Color(ring.color)),
    [rings]
  );

  const applyColors = (step) => {
    const count = baseColors.length;
    for (let i = 0; i < count; i += 1) {
      const mat = materialRefs.current[i];
      if (mat) {
        const src = baseColors[stepColorIndex(i, count, colorStep, step)];
        if (mat.color?.isColor) mat.color.copy(src);
        if (mat.uniforms?.uColor?.value?.isColor) {
          mat.uniforms.uColor.value.copy(src);
        }
      }
    }
    lastStep.current = step;
  };

  useLayoutEffect(() => {
    materialRefs.current.length = rings.length;
    lastStep.current = -1;
    applyColors(0);
  }, [baseColors, colorStep, colorStepSpeed, materialTransform, rings.length]);

  useFrame(({ clock }) => {
    const step =
      colorStep === 'off' || colorStepSpeed <= 0
        ? 0
        : Math.floor(clock.elapsedTime * colorStepSpeed + 1e-6);
    if (lastStep.current !== step) applyColors(step);
  });

  let ir = innerRadius;
  const halos = rings.map((ring, index) => {
    const inner = ir;
    const outer = ir + ring.width;
    ir = outer;
    return (
      <Ring
        key={`ring-${index}`}
        innerRadius={inner}
        outerRadius={outer}
        color={ring.color}
        metallic={ring.metallic}
        paintSeed={index * 37.917 + 11}
        materialTransform={materialTransform}
        onMaterialRef={(mat) => {
          materialRefs.current[index] = mat;
        }}
        position={[0, 0, 0]}
      />
    );
  });

  return <group {...props}>{halos}</group>;
}
