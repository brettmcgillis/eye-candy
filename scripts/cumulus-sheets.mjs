#!/usr/bin/env node

/* eslint-disable import/no-extraneous-dependencies, no-await-in-loop, no-restricted-syntax */
// Contact sheets for picking the claymation colours: every palette as swatches,
// then whole-piece schemes and gradient halos rendered on the scene.
//   node scripts/cumulus-sheets.mjs [--out output/cumulus-claymation]
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

import {
  HAND_SCHEMES,
  allPalettes,
  schemeFrom,
} from './lib/claymationPalettes.mjs';
import createBrowser from './lib/cumulusBrowser.mjs';
import { loadKernel, parseCli } from './lib/cumulusRender.mjs';

const TILE = { width: 360, height: 640 };
const outAt = process.argv.indexOf('--out');
const out = path.resolve(
  outAt > 0 ? process.argv[outAt + 1] : 'output/cumulus-claymation'
);
const escape = (text) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const text = (x, y, size, value, fill = '#fff') =>
  `<text x="${x}" y="${y}" font-family="Helvetica" font-size="${size}" fill="${fill}">${escape(value)}</text>`;

async function swatchIndex(palettes) {
  const columns = 5;
  const cell = { width: 420, height: 46 };
  const rows = Math.ceil(palettes.length / columns);
  const body = palettes.map(({ name, colors }, i) => {
    const x = (i % columns) * cell.width + 10;
    const y = Math.floor(i / columns) * cell.height + 8;
    const step = (cell.width - 30) / colors.length;
    return (
      text(x, y + 12, 13, `${i + 1}. ${name}`) +
      colors
        .map(
          (color, c) =>
            `<rect x="${x + c * step}" y="${y + 17}" width="${step + 0.5}" height="19" fill="${color}"/>`
        )
        .join('')
    );
  });
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${columns * cell.width}" height="${rows * cell.height + 16}"><rect width="100%" height="100%" fill="#111"/>${body.join('')}</svg>`;
  await sharp(Buffer.from(svg))
    .png()
    .toFile(path.join(out, 'palettes-all.png'));
}

async function sheet(browser, thoughts, options, tiles, columns, file) {
  const drawn = [];
  for (const { label, colors, set } of tiles) {
    const config = {
      ...options,
      ...thoughts.presetPins('Claymation'),
      cameraZoom: 1.5,
      ...set,
    };
    const bounds = await browser.load({ config, name: 'sheet' });
    const view = thoughts.frameThought({ bounds, config, options });
    await browser.capture(view, 0.1);
    const frame = await browser.capture(view, 0.2);
    const strip = colors
      .map(
        (color, i) =>
          `<rect x="${(i * TILE.width) / colors.length}" y="${TILE.height - 26}" width="${TILE.width / colors.length + 0.5}" height="26" fill="${color}"/>`
      )
      .join('');
    const caption = `<svg xmlns="http://www.w3.org/2000/svg" width="${TILE.width}" height="${TILE.height}"><rect width="${TILE.width}" height="34" fill="#000"/>${text(8, 23, 16, label)}${strip}</svg>`;
    drawn.push(
      await sharp(frame.data, {
        raw: { width: frame.width, height: frame.height, channels: 4 },
      })
        .resize(TILE.width, TILE.height)
        .composite([{ input: Buffer.from(caption) }])
        .png()
        .toBuffer()
    );
    process.stdout.write(`${file}: ${drawn.length}/${tiles.length}\n`);
  }
  await sharp({
    create: {
      width: columns * (TILE.width + 6),
      height: Math.ceil(drawn.length / columns) * (TILE.height + 6),
      channels: 3,
      background: '#000000',
    },
  })
    .composite(
      drawn.map((input, i) => ({
        input,
        left: (i % columns) * (TILE.width + 6),
        top: Math.floor(i / columns) * (TILE.height + 6),
      }))
    )
    .jpeg({ quality: 92 })
    .toFile(path.join(out, file));
}

await mkdir(out, { recursive: true });
const palettes = await allPalettes();
await swatchIndex(palettes);

// Many colours, but not so many that eight ring bands cannot tell them apart.
const rich = palettes.filter(
  ({ colors }) => colors.length >= 6 && colors.length <= 36
);
const spread = (count) =>
  Array.from(
    { length: count },
    (_, i) => rich[Math.floor((i * rich.length) / count)]
  );
const numbered = (palette) =>
  `${palettes.indexOf(palette) + 1}. ${palette.name}`;

const schemes = [
  ...Object.entries(HAND_SCHEMES).map(([label, set]) => ({
    label,
    set,
    colors: [
      set.backgroundColor,
      set.ringsSilver,
      set.ringsWhite,
      set.ringsBlack,
      set.ringsBlue,
      set.ringsLightblue,
    ],
  })),
  ...spread(16).map((palette) => ({
    label: numbered(palette),
    set: schemeFrom(palette),
    colors: palette.colors,
  })),
];
const gradients = spread(24).map((palette) => ({
  label: numbered(palette),
  set: {
    ringsStyle: 'gradient',
    ringsPalette: palette.name,
    ringsPaletteExact: true,
    ringsSteps: Math.min(24, Math.max(8, palette.colors.length)),
  },
  colors: palette.colors,
}));

const { options } = await parseCli('still', [
  '--width',
  String(TILE.width * 2),
  '--height',
  String(TILE.height * 2),
  '--pixelRatio',
  '1',
]);
const { thoughts } = await loadKernel();
const browser = await createBrowser(options);
try {
  await sheet(browser, thoughts, options, schemes, 5, 'schemes.jpg');
  await sheet(browser, thoughts, options, gradients, 6, 'gradient-halos.jpg');
} finally {
  await browser.dispose();
}
process.stdout.write(`${out}\n`);
process.exit(0);
