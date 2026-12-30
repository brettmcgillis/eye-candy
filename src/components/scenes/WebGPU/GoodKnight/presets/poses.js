import BAKED from './bakedPoses';

// A pose is a drop (root placement + per-joint bends in degrees, world-rest
// axes) that the ragdoll settles from, plus the props it settled against.
// `.gk-bake.mjs` settles each drop headlessly and writes bakedPoses.js; the
// scene places the baked bodies so every load is the same corpse.
export const POSE_DROPS = {
  fallen: {
    label: 'Fallen in the grass',
    drop: {
      root: { position: [0, 0.35, 0], rotation: [-90, 0, 20] },
      joints: {
        head: [0, 40, 0],
        upperArmL: [0, 0, 70],
        forearmL: [-25, 0, 0],
        upperArmR: [-30, 0, -30],
        forearmR: [-60, 0, 0],
        thighL: [-30, 0, 10],
        shinL: [50, 0, 0],
        thighR: [0, 0, -8],
      },
    },
  },
  slumped: {
    label: 'Slumped against a stump',
    stump: { position: [0, 0, -0.55], radius: 0.5, height: 0.55 },
    drop: {
      root: { position: [0, 0.14, 0.2], rotation: [-12, 0, 0] },
      joints: {
        chest: [-10, 0, 0],
        head: [20, 0, 0],
        thighL: [-88, 0, 8],
        thighR: [-84, 0, -8],
        shinL: [12, 0, 0],
        shinR: [30, 0, 0],
      },
    },
  },
};

POSE_DROPS.kneeling = {
  label: 'Taken a knee',
  rigid: true,
  swordSide: 'back',
  drop: {
    root: { position: [0, 0.48, 0], rotation: [0, 0, 0] },
    joints: {
      chest: [40, 0, 0],
      head: [35, 0, 0],
      thighL: [-95, 0, 15],
      shinL: [95, 0, 0],
      thighR: [8, 0, -30],
      shinR: [90, 0, 0],
      upperArmL: [-20, 0, 10],
      forearmL: [-40, 0, 0],
      upperArmR: [-25, 0, -10],
      forearmR: [-50, 0, 0],
    },
  },
};

POSE_DROPS.vigil = {
  label: 'Bowed on one knee',
  swordSide: 'back',
  drop: {
    root: { position: [0, 0.418, -0.07], rotation: [0, 0, 0] },
    joints: {
      chest: [24, -5, -4],
      head: [29, -12, 7],
      thighL: [-94, 12, 4],
      shinL: [96, 0, 0],
      thighR: [10, 4, -4],
      shinR: [75, 0, 0],
      upperArmL: [-28, -14, -19],
      forearmL: [-36, 0, 0],
      upperArmR: [-64, 5, -11],
      forearmR: [-54, 2, 34],
    },
  },
};
POSE_DROPS.meadow = {
  label: 'At rest in the grass',
  drop: {
    root: { position: [0, 0.125, 0], rotation: [-90, 0, 0] },
    joints: {
      chest: [-1, -6, 4],
      head: [-4, -54, -9],
      upperArmL: [-5, 20, 34],
      forearmL: [-4, 0, 0],
      upperArmR: [-91, -67, 75],
      forearmR: [0, 0, 0],
      thighL: [-16, 19, 10],
      shinL: [25, 0, 0],
      thighR: [-4, -22, -1],
      shinR: [1, 0, 0],
    },
  },
};
POSE_DROPS.rest = {
  label: 'Seated by the stump',
  stump: { position: [0, 0, -0.49], radius: 0.47, height: 0.59 },
  drop: {
    root: { position: [0, 0.095, 0.25], rotation: [-12, 0, 0] },
    joints: {
      chest: [-3, 5, 9],
      head: [40, -25, 15],
      thighL: [-105, 17, 8],
      shinL: [58, 0, 0],
      thighR: [-78, -18, -7],
      shinR: [6, 0, 0],
      upperArmL: [2, 12, -11],
      forearmL: [-17, 0, 0],
      upperArmR: [4, 9, -28],
      forearmR: [-1, -37, 38],
    },
  },
};

export const POSES = Object.fromEntries(
  Object.entries(POSE_DROPS).map(([id, pose]) => [
    id,
    { ...pose, bodies: BAKED[id] },
  ])
);

export const POSE_OPTIONS = Object.fromEntries(
  Object.entries(POSE_DROPS).map(([id, { label }]) => [label, id])
);

export const SETTLE_STEPS = 600;
export const WORLD_FRICTION = 1.3;
