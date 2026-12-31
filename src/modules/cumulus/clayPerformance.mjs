import { CLAY_GRADIENTS, CLAY_SCHEMES } from './claySchemes.mjs';

// One quiet loop: clay creeps over the scene in the scene's own colours, a thumb
// presses it through the schemes, the halo is taken apart and laid again ring by
// ring, the thumb goes on through the gradients, and the clay creeps back off.
// Times are in seconds.
export const PERFORMANCE = {
  length: 56,
  frontOn: [1.5, 8],
  unroll: 24,
  regrow: 26.5,
  frontOff: [48.5, 54.5],
};

const HOME = 'cumulus';

// Each press of the thumb and the whole-piece scheme it leaves behind.
const SCHEME_PRESSES = [
  [12.75, 'primary'],
  [14.25, 'Midnight 15'],
  [15.75, 'Rare Vintage'],
  [17.25, 'mint'],
  [18.75, 'Cobalt Desert 7'],
  [20.25, 'Strawberry 14'],
  [21.75, 'mono'],
];

// The same for the halo gradients, with the scheme lending its sky and bone.
const GRADIENT_PRESSES = [
  [26, 'Cherry Love (lospec)', 'Cherry Love'],
  [33, 'Everglow Diamond (lospec)', 'Midnight 15'],
  [34.25, 'Rilkean Heart (lospec)', 'Rilkean Heart'],
  [35.5, 'Cosmo Zoids (lospec)', 'Cosmo Zoids'],
  [36.75, 'Emerald Expanse (lospec)', 'mint'],
  [38, 'Bishbuckler', 'primary'],
  [39.25, 'Witching Hour (lospec)', 'Witching Hour'],
  [40.5, 'Hot Spring 6 (lospec)', 'Hot Spring 6'],
  [41.75, 'Icy Witch (lospec)', 'Bloodstem'],
  [43, 'Vintage Voltage (lospec)', 'mono'],
  [44.25, 'Strawberry 14 (lospec)', 'Strawberry 14'],
];

const HOME_PRESS = 46;

// Never closer than a third of a second: faster full-screen colour changes can
// trigger photosensitive seizures.
export const PRESSES = [
  ...SCHEME_PRESSES.map(([at]) => at),
  ...GRADIENT_PRESSES.map(([at]) => at),
  HOME_PRESS,
];

const tapSchemes = [
  ...Object.keys(CLAY_SCHEMES).filter((name) => name !== 'classic'),
  'preset',
];
// The scheme after this one, round to the preset's own colours and on again.
export const nextScheme = (scheme) =>
  tapSchemes[(tapSchemes.indexOf(scheme) + 1) % tapSchemes.length];

function gradientLook(name, scheme) {
  const { backgroundColor, cloudColor, claySkullColor, clayFemurColor } =
    CLAY_SCHEMES[scheme];
  return {
    backgroundColor,
    cloudColor,
    claySkullColor,
    clayFemurColor,
    clayScheme: 'preset',
    ringsStyle: 'gradient',
    ringsPalette: name,
    ringsPaletteExact: true,
    ringsSteps: CLAY_GRADIENTS.find((entry) => entry.name === name).steps,
    ringsColorStep: 'outward',
    ringsColorStepSpeed: 4,
  };
}

// What the performance changes in the controls, and when.
const CUES = [
  { at: 0, look: { clayFront: 0 } },
  { at: PERFORMANCE.frontOn[1], look: {} },
  ...SCHEME_PRESSES.map(([at, clayScheme]) => ({ at, look: { clayScheme } })),
  ...GRADIENT_PRESSES.map(([at, name, scheme]) => ({
    at,
    look: gradientLook(name, scheme),
  })),
  { at: HOME_PRESS, look: {} },
  { at: PERFORMANCE.frontOff[0], look: { clayFront: 0 } },
].map(({ at, look }) => ({
  at,
  look: { clayFront: 1, clayFrontPlay: false, clayScheme: HOME, ...look },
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
  const off = unroll + (1 - order) * 0.9;
  const on = regrow + order * 3.4;
  return 1 - ramp(t, off, off + 0.9) + ramp(t, on, on + 1.6);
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

// The print closes up more slowly than a tap's, but the shove is the same: the
// head gives way under the thumb and rocks back.
export function performancePress(t) {
  const at = PRESSES.findLast((time) => time - 0.25 <= t);
  if (at === undefined) return { depth: 0, hit: 0 };
  const since = t - at;
  return {
    depth: ramp(since, -0.25, 0) * (1 - ramp(since, 0.35, 1.1)),
    hit: thumbPress(since).hit,
  };
}
