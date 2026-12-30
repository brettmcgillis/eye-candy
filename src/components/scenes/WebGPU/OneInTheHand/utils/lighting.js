// Slot declaration consumed by useSceneLightingControls + LightingRig.
// Slot ids drive the flat `light<Slot><Prop>` preset keys.
const LIGHTING = {
  ambient: {
    color: '#b8a898',
    intensity: 0.25,
    type: 'ambient',
  },
  hemi: {
    groundColor: '#1a1412',
    intensity: 0.45,
    skyColor: '#8aa4c8',
    type: 'hemisphere',
  },
  key: {
    color: '#ffe4bd',
    intensity: 2.9,
    position: { azimuth: 34, elevation: 42, radius: 5.5 },
    shadow: {
      bias: -0.0004,
      extent: 2.2,
      far: 12,
      mapSize: 2048,
      near: 0.5,
      normalBias: 0.02,
    },
    target: [0, 1.38, 0.05],
    type: 'directional',
  },
  fill: {
    color: '#7fa0cc',
    intensity: 0.85,
    position: { azimuth: -62, elevation: 18, radius: 5.0 },
    target: [0, 1.38, 0],
    type: 'directional',
  },
  rim: {
    color: '#ffd29e',
    intensity: 2.1,
    position: { azimuth: -152, elevation: 32, radius: 4.8 },
    target: [0, 1.42, 0],
    type: 'directional',
  },
  heart: {
    color: '#ff9666',
    decay: 2,
    distance: 2.2,
    intensity: 0.9,
    position: [0.02, 1.34, 0.14],
    type: 'point',
  },
};

export default LIGHTING;
