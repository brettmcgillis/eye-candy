import { COMPOSITION_OPTIONS } from '../utils/compositions';

export const LIGHTING_OPTIONS = {
  'Radiance Cascades': 'cascades',
  'Shadow Map': 'shadowMap',
};

export function cascadeControls(p) {
  return {
    lightingMode: {
      label: 'Lighting',
      options: LIGHTING_OPTIONS,
      value: p.lightingMode,
    },
    composition: {
      label: 'Composition',
      options: COMPOSITION_OPTIONS,
      value: p.composition,
    },
    cascadeSwarm: { label: 'Swarm Too', value: p.cascadeSwarm },
    compositionSpeed: {
      label: 'Speed',
      max: 3,
      min: 0,
      step: 0.05,
      value: p.compositionSpeed,
    },
    compositionDensity: {
      label: 'Density',
      max: 3,
      min: 0.25,
      step: 0.05,
      value: p.compositionDensity,
    },
    compositionScale: {
      label: 'Scale',
      max: 4,
      min: 0.5,
      step: 0.05,
      value: p.compositionScale,
    },
    compositionShape: {
      label: 'Shape',
      max: 1,
      min: 0,
      step: 0.01,
      value: p.compositionShape,
    },
    cascadeExposure: {
      label: 'Exposure (stops)',
      max: 6,
      min: -4,
      step: 0.25,
      value: p.cascadeExposure,
    },
    bounceLight: {
      label: 'Bounce',
      max: 0.95,
      min: 0,
      step: 0.01,
      value: p.bounceLight,
    },
    cascadeResolution: {
      label: 'Resolution',
      options: { 256: '256', 512: '512', 1024: '1024' },
      value: p.cascadeResolution,
    },
    cascadeTent: { label: 'Tent Filter', value: p.cascadeTent },
    fieldMargin: {
      label: 'Off-screen Margin',
      max: 1,
      min: 0,
      step: 0.05,
      value: p.fieldMargin,
    },
  };
}

export function fogControls(p) {
  return {
    fogMode: {
      label: 'Medium',
      options: { None: 'none', Smoke: 'smoke', Uniform: 'uniform' },
      value: p.fogMode,
    },
    fogDensity: {
      label: 'Density',
      max: 40,
      min: 0,
      step: 0.1,
      value: p.fogDensity,
    },
    fogGlow: { label: 'Glow', max: 4, min: 0, step: 0.01, value: p.fogGlow },
    fogScatter: {
      label: 'Scatter',
      max: 0.95,
      min: 0,
      step: 0.01,
      value: p.fogScatter,
    },
    fogColor: { label: 'Glow Colour', value: p.fogColor },
    fogScale: {
      label: 'Scale',
      max: 12,
      min: 0.5,
      step: 0.1,
      value: p.fogScale,
    },
    fogCover: { label: 'Cover', max: 1, min: 0, step: 0.01, value: p.fogCover },
    fogSpeed: { label: 'Drift', max: 3, min: 0, step: 0.05, value: p.fogSpeed },
  };
}
