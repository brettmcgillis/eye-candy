import { CLAY_GRADIENTS, CLAY_SCHEMES } from './claySchemes.mjs';

// One looping scene played by the skull: the clay rolls on, he wakes, gets
// rained on, gets thumbed into every colour scheme, loses his halo and grows it
// back through the gradients, then the clay rolls off. Times are in seconds.
export const PERFORMANCE = {
  length: 44,
  frontOn: [2, 7],
  wake: 8,
  rain: 11.75,
  unroll: 29.75,
  regrow: 32.25,
  gradientsEnd: 38.25,
  sleep: 39.5,
  frontOff: [40.5, 43.5],
};

const pose = (time) => Math.round(time * 12) / 12;
// Never closer than a third of a second: faster full-screen colour changes can
// trigger photosensitive seizures.
export const PRESSES = [
  18.75,
  20.5,
  21.75,
  22.75,
  23.5,
  24.17,
  24.75,
  25.25,
  25.67,
  26,
  ...Array.from({ length: 10 }, (_, i) => 26 + (i + 1) / 3),
].map(pose);

const pressSchemes = [
  ...Object.keys(CLAY_SCHEMES).filter((name) => name !== 'classic'),
  'preset',
];
// The scheme after this one, round to the preset's own colours and on again.
export const nextScheme = (scheme) =>
  pressSchemes[(pressSchemes.indexOf(scheme) + 1) % pressSchemes.length];

const gradientSeconds =
  (PERFORMANCE.gradientsEnd - PERFORMANCE.regrow) / CLAY_GRADIENTS.length;

// What the performance changes in the controls, and when.
const CUES = [
  { at: 0, look: { clayFront: 0 } },
  { at: PERFORMANCE.frontOn[1], look: {} },
  ...PRESSES.map((at, i) => ({ at, look: { clayScheme: pressSchemes[i] } })),
  ...CLAY_GRADIENTS.map(({ name, steps }, i) => ({
    at: PERFORMANCE.regrow + i * gradientSeconds,
    look: {
      ringsStyle: 'gradient',
      ringsPalette: name,
      ringsPaletteExact: true,
      ringsSteps: steps,
      ringsColorStep: 'outward',
      ringsColorStepSpeed: 8,
    },
  })),
  { at: PERFORMANCE.gradientsEnd, look: {} },
  { at: PERFORMANCE.frontOff[0], look: { clayFront: 0 } },
].map(({ at, look }) => ({
  at,
  look: { clayFront: 1, clayFrontPlay: false, clayScheme: 'preset', ...look },
}));

export const performanceCue = (t) =>
  CUES.findLastIndex(({ at }) => at <= t + 1e-6);
export const performanceLook = (cue) => CUES[cue].look;

const clamp = (x) => Math.min(1, Math.max(0, x));

// Eased 0 to 1 as time runs from `from` to `to`.
export function ramp(time, from, to) {
  const x = clamp((time - from) / (to - from));
  return x * x * (3 - 2 * x);
}

export function performanceFront(t) {
  const [onFrom, onTo] = PERFORMANCE.frontOn;
  const [offFrom, offTo] = PERFORMANCE.frontOff;
  return (
    clamp((t - onFrom) / (onTo - onFrom)) -
    clamp((t - offFrom) / (offTo - offFrom))
  );
}

// How much of a ring is laid, `order` running 0 at the hole to 1 at the rim.
export function performanceRing(t, order) {
  const { unroll, regrow } = PERFORMANCE;
  const off = unroll + (1 - order) * 0.5;
  const on = regrow + order * 2.6;
  return 1 - ramp(t, off, off + 0.6) + ramp(t, on, on + 1.2);
}

// A thumb landing at zero: `depth` of the print, `hit` how far it shoves the
// skull. It stays down for `hold` seconds, then the clay springs back.
export function thumbPress(since, hold = 0.35) {
  const held = Math.max(0, since - hold);
  const after = Math.max(0, since);
  return {
    depth: ramp(since, -0.17, 0) * Math.exp(-held * 2.2) * Math.cos(held * 8),
    hit: ramp(since, -0.09, 0) * Math.exp(-after * 4) * Math.cos(after * 11),
  };
}

export function performancePress(t) {
  const at = PRESSES.findLast((time) => time - 0.17 <= t);
  if (at === undefined) return { depth: 0, hit: 0 };
  const { depth, hit } = thumbPress(t - at);
  return { depth: depth * (1 - ramp(t, 32, 32.5)), hit };
}

// Snaps between keyed values in two poses and holds, the way eyes move.
const track = (keys, t) =>
  keys.reduce(
    (sum, [at, value], i) =>
      sum + (value - (keys[i - 1]?.[1] ?? 0)) * ramp(t, at, at + 0.17),
    0
  );

const blinkAt = (at) => [
  [at, 1],
  [at + 0.25, 0],
];
const slowPresses = PRESSES.filter((at) => at < 24);
const rapidPresses = PRESSES.filter((at) => at >= 24);

const LIDS = [
  ...blinkAt(9.25),
  ...blinkAt(9.75),
  // Unimpressed by the rain.
  [14, 0.45],
  [15.25, 1],
  [15.6, 0.45],
  [17, 0],
  ...slowPresses.flatMap((at) => [
    [at - 0.17, 1],
    [at + 0.35, 0],
  ]),
  ...blinkAt(31.25),
  ...blinkAt(31.67),
  ...blinkAt(39),
];
const YAW = [
  [10.25, -0.6],
  [10.75, 0.6],
  [11.25, 0],
  ...rapidPresses.map((at, i) => [at, i % 2 ? 0.45 : -0.45]),
  [29.6, 0],
  [33.5, 0.45],
  [35, -0.45],
  [36.5, 0],
];
const PITCH = [
  [11.25, -0.6],
  [13.75, 0],
  [16.92, -0.6],
  [17.75, 0],
  // Up at the thumb between presses, then at the missing halo.
  ...slowPresses.flatMap((at) => [
    [at - 0.42, -0.45],
    [at + 0.4, 0],
  ]),
  [30, -0.6],
  [38.25, 0],
];
const TO_CAMERA = [
  [13.75, 1],
  [16.92, 0],
  [17.75, 1],
  ...slowPresses.flatMap((at) => [
    [at - 0.42, 0],
    [at + 0.4, 1],
  ]),
  [24, 0],
  [38.25, 1],
];
const SHOCK = [
  [PRESSES[0] + 0.35, 1],
  [20, 0],
  [24, 1],
  [31.25, 0],
];

export function performanceEyes(t) {
  const { wake, sleep } = PERFORMANCE;
  return {
    out: ramp(t, wake, wake + 0.8) - ramp(t, sleep, sleep + 0.8),
    closed: track(LIDS, t),
    yaw: track(YAW, t),
    pitch: track(PITCH, t),
    toCamera: track(TO_CAMERA, t),
    shock: track(SHOCK, t),
  };
}
