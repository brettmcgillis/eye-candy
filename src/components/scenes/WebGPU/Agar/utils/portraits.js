import { mulberry32 } from '@utils/noise2d';

const clusters = {
  velvet: [
    [0.44, 0.5, 0.139],
    [0.59, 0.55, 0.098],
    [0.55, 0.39, 0.067],
    [0.25, 0.58, 0.052],
  ],
  pleats: [
    [0.36, 0.43, 0.11],
    [0.455, 0.49, 0.104],
    [0.56, 0.52, 0.105],
    [0.64, 0.6, 0.087],
    [0.55, 0.39, 0.061],
  ],
  charcoal: [
    [0.49, 0.51, 0.16],
    [0.31, 0.45, 0.062],
    [0.61, 0.38, 0.049],
    [0.66, 0.58, 0.07],
  ],
  crimson: [
    [0.46, 0.52, 0.072],
    [0.56, 0.47, 0.057],
    [0.58, 0.59, 0.044],
    [0.39, 0.43, 0.046],
    [0.33, 0.55, 0.033],
    [0.47, 0.36, 0.029],
  ],
  gold: [
    [0.37, 0.47, 0.039],
    [0.63, 0.58, 0.047],
    [0.54, 0.35, 0.032],
    [0.45, 0.67, 0.026],
  ],
};

export const portraits = Object.keys(clusters);

export function portraitSites(seed, layout) {
  const random = mulberry32(seed);
  const species = portraits.indexOf(layout);
  const sites = [];
  clusters[layout].forEach(([x, y, r], index) => {
    const type = species === 4 ? index : species;
    sites.push([x, y, r, type]);
    const count = species === 3 ? 10 : 5;
    for (let i = 0; i < count; i += 1) {
      const angle = random() * Math.PI * 2;
      const radius = 0.006 + r * random() ** 2 * 0.38;
      const d = r * (0.84 + random() * 1.46);
      sites.push([
        x + Math.cos(angle) * d,
        y + Math.sin(angle) * d,
        radius,
        type,
      ]);
    }
  });
  return sites;
}
