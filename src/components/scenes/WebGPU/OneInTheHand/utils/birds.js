export const BIRD_SPECIES = {
  robin: {
    baseRotationY: 0,
    baseScale: 0.96,
    clips: [
      'Robin_Bird_Idle2',
      'Robin_Bird_Idle',
      'Robin_Bird_Call',
      'Robin_Bird_Call2',
      'Robin_Bird_Eat',
      'Robin_Bird_Eat2',
      'Robin_Bird_Eat3',
      'Robin_Bird_Fly',
    ],
    defaultClip: 'Robin_Bird_Idle',
    file: 'robin__bird.glb',
    footOffset: [0, -0.001, 0.004],
    label: 'European Robin',
  },
  easternBlueBird: {
    baseRotationY: 0.14,
    baseScale: 0.0034,
    clips: ['Animation'],
    defaultClip: 'Animation',
    file: 'eastern_blue_bird.glb',
    footOffset: [0.06, -0.05, 3.33],
    label: 'Eastern Bluebird',
  },
  kingfisher: {
    baseRotationY: -0.14,
    baseScale: 0.062,
    clips: ['idleA1_bird', 'idleA2_bird', 'idleB1', 'fly1_bird'],
    defaultClip: 'idleA1_bird',
    file: 'KingFisher.glb',
    footOffset: [-0.067, -0.63, 0.17],
    label: 'Kingfisher',
  },
  redWingedBlackBird: {
    baseRotationY: 0,
    baseScale: 0.54,
    clips: ['Head Turn'],
    defaultClip: 'Head Turn',
    file: 'red-winged_blackbird.glb',
    footOffset: [0, 0.004, 0.002],
    label: 'Red-Winged Blackbird',
  },
  hummingbirdIdle: {
    baseRotationY: -Math.PI / 2,
    baseScale: 86,
    clips: ['Take 001'],
    defaultClip: 'Take 001',
    file: 'HummingBirdIdle.glb',
    footOffset: [0.0066, -0.0213, 0.0429],
    label: 'Hummingbird (Perched)',
  },
  hummingbird: {
    baseRotationY: -Math.PI / 2,
    baseScale: 0.052,
    clips: ['Take 001'],
    defaultClip: 'Take 001',
    file: 'hummingbird.glb',
    footOffset: [39.58, -38.76, 81.36],
    label: 'Hummingbird (Hover)',
  },
};

export const BIRD_MODEL_OPTIONS = Object.fromEntries(
  Object.entries(BIRD_SPECIES).map(([key, spec]) => [spec.label, key])
);

export const ALL_BIRD_CLIPS = Object.fromEntries([
  ['Auto (Species Default)', 'auto'],
  ...Array.from(
    new Set(Object.values(BIRD_SPECIES).flatMap((spec) => spec.clips))
  ).map((clip) => [clip, clip]),
]);

export function resolveBirdClip(speciesKey, requestedClip, animations) {
  const spec = BIRD_SPECIES[speciesKey] || BIRD_SPECIES.robin;
  const clipNames = (animations || []).map((clip) => clip.name);

  if (
    requestedClip &&
    requestedClip !== 'auto' &&
    clipNames.includes(requestedClip)
  ) {
    return requestedClip;
  }

  if (spec.defaultClip && clipNames.includes(spec.defaultClip)) {
    return spec.defaultClip;
  }

  return clipNames[0] || null;
}
