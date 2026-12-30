export const REACH_OPTIONS = {
  None: 'none',
  'Aim At Lens': 'aim',
  'Offer Forward': 'offer',
  Brandish: 'brandish',
  'Inspect Find': 'inspect',
};

const RIGHT_ARM = ['RightForeArm_041', 'RightArm_040', 'RightShoulder02_039'];
const LEFT_ARM = ['LeftForeArm_055', 'LeftArm_054', 'LeftShoulder02_053'];

export const REACH_LOOK = {
  aim: 'lens',
  offer: 'lens',
  brandish: 'lens',
  inspect: 'hand',
};

export const REACHES = {
  aim: [
    {
      chain: RIGHT_ARM,
      tip: 'RightHand_042',
      goal: [0.01, 0.35, 0.33],
      axis: [0, 0.909, -0.416],
      face: 'lens',
      up: [0.909, 0.173, 0.378],
      sway: { goal: 0.004, turn: 0.02, rate: 1.1 },
    },
    { chain: LEFT_ARM, tip: 'LeftHand_056', goal: [0.04, 0.33, 0.3] },
  ],
  offer: [
    {
      chain: RIGHT_ARM,
      tip: 'RightHand_042',
      goal: [-0.07, 0.41, 0.27],
      axis: [0, 0, -1],
      face: [0, 0.2, 1],
      up: [0, -1, 0],
      sway: { goal: 0.008, turn: 0.12, rate: 0.8 },
    },
  ],
  brandish: [
    {
      chain: RIGHT_ARM,
      tip: 'RightHand_042',
      goal: [-0.12, 0.5, 0.2],
      axis: [0.64, -0.04, -0.76],
      face: [-0.2, 0.75, 0.6],
      sway: { goal: 0.018, turn: 0.25, rate: 1.6 },
    },
  ],
  inspect: [
    {
      chain: RIGHT_ARM,
      tip: 'RightHand_042',
      goal: [-0.05, 0.28, 0.33],
      axis: [0, 0.909, -0.416],
      up: [0.909, 0.173, 0.378],
      face: [1, 0.1, 0.35],
      sway: { goal: 0.012, turn: 0.6, rate: 1.2 },
    },
    { chain: LEFT_ARM, tip: 'LeftHand_056', goal: [0.05, 0.27, 0.3] },
  ],
};
