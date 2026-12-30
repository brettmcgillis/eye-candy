// Colour choices for the claymation film and its contact sheets.
import { readFile } from 'node:fs/promises';
import path from 'node:path';

import { REPO_ROOT } from './loadModules.mjs';

export async function allPalettes() {
  const list = JSON.parse(
    await readFile(path.join(REPO_ROOT, 'src/utils/gradients.json'), 'utf8')
  );
  const rank = ({ name, colors }) =>
    (/losp[e]?c/i.test(name) ? 1000 : 0) + colors.length;
  return list.sort((a, b) => rank(b) - rank(a));
}

const channels = (hex) =>
  [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16) / 255);
const luminance = (hex) => {
  const [r, g, b] = channels(hex);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const mix = (a, b, t) => {
  const to = channels(b);
  return `#${channels(a)
    .map((v, i) =>
      Math.round((v + (to[i] - v) * t) * 255)
        .toString(16)
        .padStart(2, '0')
    )
    .join('')}`;
};

export const scheme = (
  sky,
  cloud,
  bone,
  [silver, white, black, blue, pale]
) => ({
  backgroundColor: sky,
  cloudColor: cloud,
  claySkullColor: bone,
  clayFemurColor: bone,
  ringsSilver: silver,
  ringsWhite: white,
  ringsBlack: black,
  ringsBlue: blue,
  ringsLightblue: pale,
});

// A whole-piece scheme from a palette: a darker colour for the sky, the lightest
// for cloud and bone, and five spread across the rest for the halo.
export function schemeFrom({ colors }) {
  const sorted = [...colors].sort((a, b) => luminance(a) - luminance(b));
  const last = sorted.length - 1;
  const at = (t) => sorted[Math.round(t * last)];
  return scheme(
    at(0.3),
    mix(sorted[last], '#ffffff', 0.45),
    mix(sorted[last], '#efe3c6', 0.6),
    [at(0.85), at(0.55), at(0), at(0.7), at(0.45)]
  );
}

export const HAND_SCHEMES = {
  clay: scheme('#5fa8d8', '#ffffff', '#efe3c6', [
    '#f4f1ea',
    '#9c9a96',
    '#2b2b2e',
    '#d6261f',
    '#f4f1ea',
  ]),
  primary: scheme('#5fa8d8', '#ffffff', '#efe3c6', [
    '#e23b2e',
    '#f7c631',
    '#1f5fbf',
    '#3a9d4a',
    '#f28a1e',
  ]),
  mono: scheme('#1d1d22', '#d8d8d8', '#efe3c6', [
    '#f4f1ea',
    '#9c9a96',
    '#2b2b2e',
    '#d6261f',
    '#f4f1ea',
  ]),
  mint: scheme('#8fc7b5', '#fffaf0', '#efe3c6', [
    '#e85d75',
    '#fff1c9',
    '#33415c',
    '#f4a259',
    '#5b8e7d',
  ]),
};
