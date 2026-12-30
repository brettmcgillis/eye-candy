/* eslint-disable no-param-reassign */
import * as THREE from 'three/webgpu';

import { claySkinMaterial } from './claySkin';
import { createDotMaterial, createEdgeMaterial } from './ribbonMaterials';

function createHullMaterial() {
  return new THREE.MeshStandardNodeMaterial({
    depthWrite: false,
    roughness: 0.75,
    side: THREE.DoubleSide,
    transparent: true,
  });
}

function createPalette() {
  const edge = createEdgeMaterial();
  const dot = createDotMaterial();
  return { edge, dot, clay: claySkinMaterial(), hull: createHullMaterial() };
}

export function createPalettes() {
  return {
    home: createPalette(),
    away: createPalette(),
    ball: createPalette(),
  };
}

export function paletteFor(entry) {
  if (entry.role === 'prop') return 'ball';
  return entry.team === 1 ? 'away' : 'home';
}

function apply(
  palette,
  { passive, relaxed, active, face, opacity, width, dot }
) {
  palette.edge.uniforms.passive.value.set(passive);
  palette.edge.uniforms.relaxed.value.set(relaxed);
  palette.edge.uniforms.active.value.set(active);
  palette.edge.uniforms.width.value = width;
  palette.dot.uniforms.rim.value.set(passive);
  palette.dot.uniforms.radius.value = dot;
  palette.clay.color.set(face);
  palette.hull.color.set(face);
  palette.hull.opacity = opacity;
}

export function syncPalettes(palettes, config) {
  const shared = {
    passive: config.passiveColor,
    opacity: config.faceOpacity,
    width: config.lineWidth,
    dot: config.dotSize,
  };
  apply(palettes.home, {
    ...shared,
    relaxed: config.relaxedColor,
    active: config.activeColor,
    face: config.faceColor,
  });
  apply(palettes.away, {
    ...shared,
    relaxed: config.rivalRelaxedColor,
    active: config.rivalActiveColor,
    face: config.rivalFaceColor,
  });
  apply(palettes.ball, {
    ...shared,
    relaxed: config.passiveColor,
    active: config.passiveColor,
    face: '#ffffff',
    opacity: Math.min(1, config.faceOpacity + 0.45),
    dot: config.dotSize * 0.6,
  });
}

export function disposePalettes(palettes) {
  Object.values(palettes).forEach((p) => {
    p.edge.material.dispose();
    p.dot.material.dispose();
    p.clay.dispose();
    p.hull.dispose();
  });
}
