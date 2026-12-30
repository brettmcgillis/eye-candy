/* eslint-disable no-param-reassign */
import React, { useLayoutEffect, useMemo, useRef } from 'react';

import { useThree } from '@react-three/fiber';

import { BufferGeometry, Color, Vector3 } from 'three';
import { TessellateModifier } from 'three/addons/modifiers/TessellateModifier.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

import { useClayAmount } from '@modules/claymation';

import streetClay from './streetClay';

const charcoal = new Color('#35313f');
const pressedParts = new Set([
  'C2',
  'LL2',
  'RL2',
  'FLW2',
  'FRW2',
  'RLW2',
  'RRW2',
  'SidewalkSlab',
]);

function pressSurface(source, scale, paving) {
  const geometry = new TessellateModifier(
    (paving ? 0.42 : 0.19) / scale,
    7
  ).modify(source);
  const { position, normal } = geometry.attributes;
  const point = new Vector3();
  for (let i = 0; i < position.count; i += 1) {
    point.fromBufferAttribute(position, i).multiplyScalar(scale);
    const { x, y, z } = point;
    const d = paving ? 0.009 : 0.014;
    position.setXYZ(
      i,
      (x + d * Math.sin(y * 8 + z * 5)) / scale,
      (y + d * Math.cos(x * 6 - z * 7)) / scale,
      (z + d * Math.sin(x * 7 + y * 5)) / scale
    );
  }
  // Weld UV seams for edge shading without averaging across the whole panel.
  const positions = new BufferGeometry().setAttribute('position', position);
  const welded = mergeVertices(positions);
  welded.computeVertexNormals();
  const smooth = new Vector3();
  for (let i = 0; i < position.count; i += 1) {
    smooth.fromBufferAttribute(welded.attributes.normal, welded.index.getX(i));
    point.fromBufferAttribute(normal, i).lerp(smooth, 0.63).normalize();
    normal.setXYZ(i, point.x, point.y, point.z);
  }
  return geometry;
}

function instanceScale(mesh) {
  let { parent } = mesh;
  while (parent) {
    if (parent.userData.clayInstanceScale)
      return parent.userData.clayInstanceScale;
    parent = parent.parent;
  }
  return 1;
}

export default function ClaySet({ children, enabled }) {
  const root = useRef();
  const gpu = useThree((s) => s.gl.isWebGPURenderer);
  const amount = useClayAmount();
  const variants = useMemo(() => new Map(), [enabled, gpu]);
  const surfaces = useMemo(() => new Map(), [enabled]);
  useLayoutEffect(
    () => () => variants.forEach(({ material }) => material.dispose()),
    [variants]
  );
  useLayoutEffect(
    () => () => surfaces.forEach((geometry) => geometry.dispose()),
    [surfaces]
  );
  useLayoutEffect(() => {
    if (!enabled) return undefined;
    const saved = new Map();
    const size = new Vector3();
    root.current.traverse((mesh) => {
      const source = mesh.material;
      if (
        !mesh.isMesh ||
        !source?.isMeshStandardMaterial ||
        (source.transparent && source.opacity === 0)
      )
        return;
      const pressed = pressedParts.has(mesh.name);
      const scale =
        (mesh.getWorldScale(size).length() / Math.sqrt(3)) *
        (mesh.isInstancedMesh ? instanceScale(mesh) : 1);
      const frequency = Math.max(
        0.001,
        Math.min(32, scale * (pressed ? 2.5 : 4))
      );
      const key = [source.uuid, pressed, frequency.toPrecision(3)].join('/');
      if (!variants.has(key)) {
        const variant = streetClay(source.color, gpu, frequency, pressed);
        const m = variant.material;
        m.side = source.side;
        m.vertexColors = source.vertexColors;
        m.map = source.map;
        m.alphaMap = source.alphaMap;
        m.alphaTest = source.alphaTest;
        m.transparent = source.transparent;
        m.opacity = source.opacity;
        variants.set(key, variant);
      }
      saved.set(mesh, [source, mesh.geometry]);
      const variant = variants.get(key);
      variant.setAmount(amount);
      mesh.material = variant.material;
      if (pressed) {
        const { geometry } = mesh;
        if (!surfaces.has(geometry))
          surfaces.set(
            geometry,
            pressSurface(geometry, scale, mesh.name === 'SidewalkSlab')
          );
        mesh.geometry = surfaces.get(geometry);
      }
      mesh.material.color
        .copy(source.color)
        .offsetHSL(0, 0.1 * amount, 0.018 * amount);
      if (Math.max(source.color.r, source.color.g, source.color.b) < 0.006)
        mesh.material.color.lerp(charcoal, Math.min(amount, 1));
    });
    return () => {
      saved.forEach(([material, geometry], mesh) => {
        mesh.material = material;
        mesh.geometry = geometry;
      });
    };
  }, [enabled, gpu, children, variants, surfaces, amount]);
  return <group ref={root}>{children}</group>;
}
