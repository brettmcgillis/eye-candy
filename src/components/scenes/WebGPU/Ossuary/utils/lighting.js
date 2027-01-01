// Clinical gallery surgical-table lighting rig:
// - Cool ambient base so shadows hold rich depth
// - Crisp warm-neutral overhead surgical key casting tight 2048 shadows
// - Cool rear-left rim light carving out teeth, ribs, and brushed steel lip
// - Subtle warm opposite bounce simulating bone subsurface return
const LIGHTING = {
  ambient: { type: 'ambient', color: '#cfd9e6', intensity: 0.22 },
  key: {
    type: 'directional',
    color: '#fff6ea',
    intensity: 2.55,
    position: { azimuth: 38, elevation: 54, radius: 13 },
    shadow: {
      mapSize: 2048,
      bias: -0.00035,
      normalBias: 0.024,
      near: 1,
      far: 28,
      extent: 6.2,
    },
  },
  rim: {
    type: 'directional',
    color: '#cfe3ff',
    intensity: 1.35,
    position: { azimuth: -145, elevation: 32, radius: 12 },
  },
  bounce: {
    type: 'directional',
    color: '#e6d2b3',
    intensity: 0.45,
    position: { azimuth: -42, elevation: 22, radius: 10 },
  },
};

export default LIGHTING;
