// The black hole on other nights: clips off the security tapes, weeks apart,
// each from another camera and with another disk.

const SMALL = {
  legacyBlackHoleDiameter: 0.3048,
  legacyDiskDiameter: 1.08,
  legacyLensDiameter: 1.55,
};
const MEDIUM = {
  legacyBlackHoleDiameter: 0.492,
  legacyDiskDiameter: 1.74,
  legacyLensDiameter: 2.5,
};
const LARGE = {
  legacyBlackHoleDiameter: 0.688,
  legacyDiskDiameter: 2.4,
  legacyLensDiameter: 3.5,
};

// Every clip keeps the same preset, so only the hole is rebuilt at a cut.
const LOOK = 'Cam 2 - BH';

const SIGHTINGS = [
  {
    at: '03:12:44',
    label: 'CAM 02',
    mods: MEDIUM,
    on: '2026-04-19',
    shot: {
      fov: [30, 42],
      from: [
        [5.07, 3.19, 1.59],
        [-0.8, 0.9, 0],
      ],
    },
  },
  {
    at: '02:51:08',
    label: 'CAM 04',
    mods: {
      ...MEDIUM,
      legacyChromaticColorSpeed: 1,
      legacyChromaticSaturation: 0,
      legacyDiskVariant: 'chromatic',
    },
    on: '2026-04-23',
    shot: {
      fov: [62, 72],
      from: [
        [-1.6, 2.6, -2.2],
        [-1, 1.2, 0],
      ],
    },
  },
  {
    at: '03:38:19',
    label: 'CAM 03',
    mods: {
      ...LARGE,
      legacyDiskBrightness: 1.1,
      legacyDiskTemperature: 3200,
      legacyDiskVariant: 'procedural',
    },
    on: '2026-04-28',
    shot: {
      fov: [34, 50],
      from: [
        [-5.88, 3.16, 1.93],
        [-1.1, 1, 0],
      ],
    },
  },
  {
    at: '03:05:52',
    label: 'CAM 05',
    mods: { blackHoleVariant: 'singularity' },
    on: '2026-05-02',
    shot: {
      fov: [44, 60],
      from: [
        [1.2, 2.5, 1.9],
        [-1, 1.2, 0],
      ],
    },
  },
  {
    at: '02:47:33',
    label: 'CAM 01',
    mods: {
      ...LARGE,
      legacyDiskBrightness: 1.1,
      legacyDiskTemperature: 22000,
      legacyDiskVariant: 'procedural',
    },
    on: '2026-05-06',
    shot: {
      fov: [36, 50],
      from: [
        [3.35, 3.03, -4.31],
        [-0.95, 0.9, -0.1],
      ],
    },
  },
  {
    at: '03:56:10',
    label: 'CAM 04',
    mods: {
      ...SMALL,
      legacyDiskBrightness: 1.3,
      legacyDiskVariant: 'texture',
    },
    on: '2026-05-09',
    shot: {
      fov: [52, 62],
      from: [
        [-1.6, 2.6, -2.2],
        [-1, 1.25, 0],
      ],
    },
  },
  {
    at: '03:21:27',
    label: 'CAM 03',
    mods: { blackHoleVariant: 'webgpu' },
    on: '2026-05-13',
    shot: {
      fov: [24, 34],
      from: [
        [-5.88, 3.16, 1.93],
        [-1.1, 1, 0],
      ],
    },
  },
].map((clip) => ({ ...clip, look: LOOK }));

export default SIGHTINGS;
