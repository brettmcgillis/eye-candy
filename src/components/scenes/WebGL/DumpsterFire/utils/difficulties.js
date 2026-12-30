const bags = ['garbage-bag', 'garbage-bag-1'];
const bulky = [...bags, 'bucket', 'beer-case-1', 'cardboard-box-3'];
const mixed = [...bulky, 'beer-bottle-1', 'apple-core', 'floppy-disk'];
const sturdy = ['cardboard-box-3', 'beer-case-1', 'bucket', 'garbage-bag'];
const stackMixed = [...sturdy, 'garbage-bag-1'];
const stackWild = [...stackMixed, 'beer-bottle-1', 'floppy-disk'];

export const stacking = [
  {
    level: 'Easy',
    gold: 3.6,
    igniteAt: 2.6,
    swaySpeed: 1.45,
    swaySpan: 1.45,
    detail: '3.6m · Slow crane',
    pool: sturdy,
  },
  {
    level: 'Medium',
    gold: 4.4,
    igniteAt: 3.0,
    swaySpeed: 1.95,
    swaySpan: 1.65,
    detail: '4.4m · Mixed trash',
    pool: stackMixed,
  },
  {
    level: 'Hard',
    gold: 5.2,
    igniteAt: 3.4,
    swaySpeed: 2.5,
    swaySpan: 1.8,
    detail: '5.2m · Fast & wild',
    pool: stackWild,
  },
];

export const lidSlam = [
  {
    level: 'Easy',
    gold: 18,
    duration: 30,
    spawnInterval: 1.15,
    fallSpeed: 3.0,
    hazardChance: 0.34,
    detail: '30s · 18 pts',
  },
  {
    level: 'Medium',
    gold: 26,
    duration: 40,
    spawnInterval: 0.88,
    fallSpeed: 3.7,
    hazardChance: 0.4,
    detail: '40s · 26 pts',
  },
  {
    level: 'Hard',
    gold: 36,
    duration: 50,
    spawnInterval: 0.66,
    fallSpeed: 4.4,
    hazardChance: 0.46,
    detail: '50s · 36 pts',
  },
];

export const demolition = [
  {
    level: 'Easy',
    gold: 130,
    detail: '12 heavy bags',
    lineup: Array.from({ length: 12 }, (_, i) => bags[i % 2]),
    boost: true,
  },
  {
    level: 'Medium',
    gold: 100,
    detail: '10 mixed throws',
    lineup: [...bulky, ...bulky.slice().reverse()],
  },
  {
    level: 'Hard',
    gold: 70,
    detail: '8 throws, tiny items',
    lineup: [...mixed].reverse(),
  },
];
export const survival = [
  {
    level: 'Easy',
    gold: 30,
    detail: '30s · Bags',
    pool: bags,
    initial: 3,
    interval: 115,
    minimum: 25,
  },
  {
    level: 'Medium',
    gold: 45,
    detail: '45s · Mixed',
    pool: bulky,
    initial: 5,
    interval: 85,
    minimum: 16,
  },
  {
    level: 'Hard',
    gold: 60,
    detail: '60s · Small litter too',
    pool: mixed,
    initial: 7,
    interval: 65,
    minimum: 12,
  },
];

export function difficulty(mode, choice) {
  return { ...mode, ...choice };
}
