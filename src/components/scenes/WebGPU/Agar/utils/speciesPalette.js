import { mulberry32 } from '@utils/noise2d';

export const cultures = [
  ['Velvet Penicillium', '#64b99f'],
  ['Pleated Biofilm', '#ffce9b'],
  ['Black Aspergillus', '#292433'],
  ['Crimson Yeast', '#de304a'],
  ['Golden Physarum', '#ffc221'],
];

export const sensitivity = [
  [0, 1.2, 1.6, 0.6],
  [1.3, 0, 1.7, 1],
  [0.65, 0.5, 0, 0.2],
  [1.5, 1.1, 1.8, 0],
];

export function inoculations(seed, layout) {
  const random = mulberry32(seed);
  const network = layout === 'network';
  const result = [];
  for (let i = 0; i < 44; i += 1) {
    const radius =
      (i === 0 ? 0.145 : 0.096 * Math.exp(-i * 0.066) + 0.009) *
      (network ? 0.44 : 1);
    const species =
      layout === 'blush'
        ? [1, 3, 1, 0, 3][i % 5]
        : [0, 1, 2, 0, 3, 0, 1][i % 7];
    for (let j = 0; j < 90; j += 1) {
      const angle = random() * Math.PI * 2;
      const r = i === 0 ? 0.132 : Math.sqrt(random()) * (0.48 - radius);
      const x = 0.5 + r * Math.cos(angle);
      const y = 0.5 + r * Math.sin(angle);
      if (
        result.every(
          ([u, v, size]) => Math.hypot(x - u, y - v) > size + radius + 0.009
        )
      ) {
        result.push([x, y, radius, species]);
        break;
      }
    }
  }
  return result;
}

export function drift(seed) {
  const random = mulberry32(seed);
  const clusters = [
    [0.4, 0.51, 0.162, 0, 9],
    [0.685, 0.608, 0.121, 1, 6],
    [0.599, 0.339, 0.094, 2, 5],
    [0.286, 0.753, 0.083, 2, 3],
    [0.623, 0.795, 0.052, 3, 4],
    [0.19, 0.38, 0.059, 1, 3],
    [0.813, 0.39, 0.053, 0, 2],
    [0.45, 0.26, 0.026, 3, 4],
  ];
  const sites = [];
  const centers = [];
  const rotation = (random() - 0.5) * 1.4;
  clusters.forEach(([x, y, r, s, count]) => {
    const a = x - 0.5;
    const b = y - 0.5;
    const cx = 0.5 + a * Math.cos(rotation) - b * Math.sin(rotation);
    const cy = 0.5 + b * Math.cos(rotation) + a * Math.sin(rotation);
    centers.push([cx, cy]);
    sites.push([cx, cy, r, s]);
    const base = random() * Math.PI * 2;
    for (let i = 0; i < count; i += 1) {
      const angle = base + random() * 4.3;
      const radius = r * (0.08 + 0.51 * random() ** 2);
      const d = r * (0.92 + random() * 0.67) - radius * 0.48;
      const u = cx + d * Math.cos(angle);
      const v = cy + d * Math.sin(angle);
      if (Math.hypot(u - 0.5, v - 0.5) < 0.487 - radius)
        sites.push([u, v, radius, s]);
    }
  });
  for (let i = 0; i < 27; i += 1) {
    const [x, y] = centers[[0, 1, 2, 3, 5][i % 5]];
    const a = random() * Math.PI * 2;
    const d = 0.117 + random() * 0.163;
    const u = x + Math.cos(a) * d;
    const v = y + Math.sin(a) * d;
    const r = 0.009 + random() ** 2 * 0.023;
    if (
      Math.hypot(u - 0.5, v - 0.5) < 0.474 - r &&
      sites.every(
        ([sx, sy, size]) => Math.hypot(u - sx, v - sy) > size + r * 0.65
      )
    )
      sites.push([u, v, r, [1, 3, 0, 3, 2][i % 5]]);
  }
  return sites;
}

export function sporeSites(seed) {
  const random = mulberry32(seed);
  return [
    [0.36, 0.54, 0],
    [0.65, 0.56, 1],
    [0.54, 0.34, 2],
    [0.47, 0.72, 3],
    [0.29, 0.33, 4],
  ].map(([x, y, s]) => [
    x + (random() - 0.5) * 0.11,
    y + (random() - 0.5) * 0.11,
    0.006 + random() * 0.003,
    s,
  ]);
}

export function shallows(seed) {
  const random = mulberry32(seed);
  const sites = [
    [0.416, 0.719, 0.052, 0],
    [0.442, 0.655, 0.028, 0],
    [0.559, 0.626, 0.033, 2],
    [0.592, 0.713, 0.043, 1],
    [0.527, 0.779, 0.028, 3],
    [0.475, 0.752, 0.013, 0],
  ];
  return sites.map(([x, y, r, s]) => [
    x + (random() - 0.5) * 0.012,
    y + (random() - 0.5) * 0.012,
    r,
    s,
  ]);
}
