export const STORY_SHOTS = [
  {
    name: 'rat',
    beat: 'crew',
    duration: 5.7,
    follow: 'rightWall',
    cue: 5.4,
  },
  {
    name: 'peek',
    beat: 'crew',
    duration: 3.3,
    from: { eye: [4.1, 0.2, -0.36], target: [0.5, -0.1, 0.75] },
    to: { eye: [4.08, 0.18, -0.28], target: [0.5, -0.05, 0.7] },
  },
  {
    name: 'crew',
    beat: 'crew',
    duration: 7,
    from: { eye: [0.9, 1.7, 4.6], target: [0, 0.3, 0] },
    to: { eye: [0.45, 1.05, 2.5], target: [0.05, 0.25, 0.1] },
  },
  {
    name: 'find',
    beat: 'crew',
    beats: [[2, 'find']],
    duration: 6,
    from: { eye: [-1.05, 0.48, 0.95], target: [0.2, 0.22, 0.55] },
    to: { eye: [-0.85, 0.48, 0.85], target: [0.2, 0.3, 0.55] },
  },
  {
    name: 'spotted',
    beat: 'standoff',
    duration: 3,
    from: { eye: [0.25, 1.45, 4.3], target: [0.25, 0.42, 0.8] },
    to: { eye: [0.25, 1.4, 4.1], target: [0.25, 0.42, 0.8] },
  },
  {
    name: 'standoff',
    beat: 'standoff',
    duration: 7,
    from: { eye: [0.25, 0.9, 3.6], target: [0.25, 0.44, 0.8] },
    to: { eye: [0.25, 0.62, 2.3], target: [0.25, 0.42, 0.8] },
  },
  {
    name: 'tape',
    beat: 'tape',
    duration: 5,
    from: { eye: [0.36, 0.5, 2.15], target: [0.24, 0.46, 1.3] },
    to: { eye: [0.3, 0.46, 1.9], target: [0.24, 0.44, 1.3] },
  },
];

export const STORY_LENGTH = STORY_SHOTS.reduce((t, s) => t + s.duration, 0);

const ease = (k) => k * k * (3 - 2 * k);

export function shotAt(seconds) {
  let t = ((seconds % STORY_LENGTH) + STORY_LENGTH) % STORY_LENGTH;
  const shot =
    STORY_SHOTS.find((s) => {
      if (t < s.duration) return true;
      t -= s.duration;
      return false;
    }) ?? STORY_SHOTS[0];
  const beat = (shot.beats ?? []).reduce(
    (b, [at, name]) => (t >= at ? name : b),
    shot.beat
  );
  return { shot, beat, k: ease(Math.min(1, t / shot.duration)) };
}
