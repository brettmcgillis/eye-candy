const LIGHTING = {
  ambient: { type: 'ambient', color: '#ffffff', intensity: 1.1 },
  key: {
    type: 'directional',
    color: '#fffaf2',
    intensity: 2.2,
    position: { azimuth: 35, elevation: 62, radius: 30 },
    shadow: {
      mapSize: 2048,
      bias: -0.0005,
      normalBias: 0.02,
      far: 80,
      extent: 14,
    },
  },
};

export default LIGHTING;
