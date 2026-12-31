#!/usr/bin/env node

/* eslint-disable import/no-extraneous-dependencies, no-await-in-loop, no-restricted-syntax */
// "All My Thoughts Are So Claymation": 58 s, 1440x2560, loops.
//   node scripts/cumulus-film.mjs --preview      a sheet of stills
//   node scripts/cumulus-film.mjs --draft        a small, quick cut to judge motion
//   node scripts/cumulus-film.mjs                the whole film
// --date 2026-12-31 sets the overlay's date, which is otherwise today's.
// Each part is written as PNG frames; a finished part is skipped on a rerun, so
// delete its folder (or pass --redo <part,part>) to render it again.
import { spawnSync } from 'node:child_process';
import {
  copyFile,
  mkdir,
  readFile,
  readdir,
  rm,
  writeFile,
} from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

import { PERFORMANCE } from '../src/modules/cumulus/clayPerformance.mjs';
import createBrowser from './lib/cumulusBrowser.mjs';
import { loadKernel, parseCli } from './lib/cumulusRender.mjs';
import { encodeFrame, overlayFor } from './lib/generatorCli.mjs';
import { REPO_ROOT } from './lib/loadModules.mjs';
import { sceneIconFile } from './lib/sceneIcons.mjs';

const FPS = 24;
// The app's own loader, one cycle, then its 0.35 s fade.
const LOADER = {
  motion: 'figureEight',
  style: 'clay',
  seconds: 2.4,
  fade: Math.round(0.35 * FPS),
};

const args = process.argv.slice(2);
const value = (flag, fallback) =>
  args.includes(flag) ? args[args.indexOf(flag) + 1] : fallback;
const only = value('--only', null)?.split(',');
const preview = args.includes('--preview');
const draft = args.includes('--draft');
const redo = value('--redo', '').split(',');
const out = path.resolve(value('--out', 'output/cumulus-to-claymation'));
const size =
  preview || draft
    ? { width: 360, height: 640 }
    : { width: 1440, height: 2560 };
// A draft starts over unless told which shots to redo.
const reuse = !preview && (!draft || args.includes('--redo'));
const kind = (preview && 'preview') || (draft && 'draft') || 'frames';

// Where the camera looks from: degrees round and up, how far, and at what.
const at = (azimuth, elevation, distance, [x, y, z]) => ({
  azimuth,
  elevation,
  distance: Math.log(distance),
  x,
  y,
  z,
});
const BROW = [-0.1, 0.8, 0.7];
const FACE = [-0.08, 0.5, 0.5];
const WHOLE = [0, 0.7, -0.3];
const HOLE = [0, 1.45, -1];
const OPEN = at(20, 8, 29, [0.15, 0.7, -0.3]);

// The cut: when each shot starts and the marks its camera passes, as
// [seconds, view]. Shots never ease in or out, so they cut on the move.
const CUTS = [
  {
    // Cumulus turning to clay, one unbroken arc.
    from: 0,
    marks: [
      [-1, OPEN],
      [1.5, at(17, 8, 26.5, WHOLE)],
      [6, at(-16, 13, 19, WHOLE)],
      [10.5, at(-34, 14, 11.2, [0, 0.95, -0.5])],
    ],
    smooth: 2,
  },
  {
    // Along the coils of the halo.
    from: 9.75,
    marks: [
      [9.75, at(18, -8, 5.4, [0.95, 1.9, -0.5])],
      [12, at(-4, -2, 5.4, [-0.7, 2.15, -0.35])],
    ],
  },
  {
    // In on the brow for the first press.
    from: 12,
    marks: [
      [12, at(-10, 6, 9, BROW)],
      [15, at(6, 3, 5.8, BROW)],
    ],
  },
  {
    // Sweeping round the whole piece.
    from: 15,
    marks: [
      [15, at(-46, 12, 15.4, WHOLE)],
      [18, at(6, 5, 13.4, WHOLE)],
    ],
  },
  {
    // Up the femur to the face.
    from: 18,
    marks: [
      [18, at(28, -4, 6.7, [1.3, 0.55, -0.7])],
      [21, at(16, 2, 7.7, FACE)],
    ],
  },
  {
    // Low, looking up past the jaw at the halo.
    from: 21,
    marks: [
      [21, at(-22, -16, 8.3, [-0.05, 0.75, 0.2])],
      [23.5, at(-12, -10, 12.5, [0, 1, -0.3])],
    ],
  },
  {
    // The halo coming apart, from below: it faces down and forward.
    from: 23.5,
    marks: [
      [23.5, at(28, -8, 12.5, [0, 1.35, -0.6])],
      [27, at(6, -2, 10.5, [0, 1.2, -0.4])],
    ],
  },
  {
    // Close over the hole as the first rings are laid.
    from: 27,
    marks: [
      [27, at(-30, -7, 7.6, [-0.15, 1.6, -0.8])],
      [29.75, at(-12, -5, 9.4, [0, 1.6, -0.8])],
    ],
  },
  {
    // Out and round as the rest go down.
    from: 29.75,
    marks: [
      [29.75, at(34, -18, 9, [0, 1.5, -0.9])],
      [32.75, at(-8, 6, 15.5, WHOLE)],
    ],
  },
  {
    from: 32.25,
    marks: [
      [32.25, at(12, 4, 6.4, BROW)],
      [34.75, at(-4, 8, 10.2, [-0.05, 1, 0])],
    ],
  },
  {
    // Down through the gradient as it steps outward.
    from: 34.75,
    marks: [
      [34.75, at(-34, -22, 10, HOLE)],
      [37.25, at(-8, -3, 6.6, [0, 1.8, -0.7])],
    ],
  },
  {
    from: 37.25,
    marks: [
      [37.25, at(38, 6, 15, WHOLE)],
      [39.75, at(-6, 10, 12.8, WHOLE)],
    ],
  },
  {
    from: 39.75,
    marks: [
      [39.75, at(-24, -8, 7, FACE)],
      [42.25, at(-6, 0, 6.1, BROW)],
    ],
  },
  {
    // Along the coils again, the other way.
    from: 42.25,
    marks: [
      [42.25, at(-16, -10, 5.8, [-0.7, 2.1, -0.4])],
      [45.25, at(14, -4, 6.7, [0.95, 1.7, -0.7])],
    ],
  },
  {
    // The last press, then clay back to cumulus on the opening frame.
    from: 45.25,
    marks: [
      [45.25, at(-18, 6, 8.6, [-0.05, 0.8, 0.2])],
      [49, at(4, 11, 18.5, WHOLE)],
      [54, OPEN],
    ],
    smooth: 2,
  },
];
const mix = (a, b, p) =>
  Object.fromEntries(
    Object.keys(a).map((key) => [key, a[key] + (b[key] - a[key]) * p])
  );

// A straight run between marks, carried on past the first and last of them.
function markAt(marks, t) {
  const next = marks.findIndex(([when]) => when > t);
  const i = Math.max(1, next < 0 ? marks.length - 1 : next);
  const [[from, a], [to, b]] = [marks[i - 1], marks[i]];
  return mix(a, b, (t - from) / (to - from));
}

// The view at `t`, averaged over `smooth` seconds either side so a path rounds
// its marks without slowing for them.
function cameraAt(t) {
  const { marks, smooth = 0 } = CUTS.findLast(({ from }) => from <= t + 1e-6);
  const rest = marks.at(-1)[1] === OPEN ? marks.at(-1)[0] : Infinity;
  const sum = { azimuth: 0, elevation: 0, distance: 0, x: 0, y: 0, z: 0 };
  let weights = 0;
  for (let i = -40; i <= 40; i += 1) {
    const weight = (1 + Math.cos((Math.PI * i) / 41)) / 2;
    const look = markAt(marks, Math.min(rest, t + (i / 40) * smooth));
    weights += weight;
    Object.keys(sum).forEach((key) => {
      sum[key] += look[key] * weight;
    });
  }
  return Object.fromEntries(
    Object.entries(sum).map(([key, total]) => [key, total / weights])
  );
}

function aim(frame, t) {
  const { azimuth, elevation, distance, x, y, z } = cameraAt(t);
  const [a, e] = [azimuth, elevation].map((d) => (d * Math.PI) / 180);
  const away = Math.exp(distance);
  const target = [x, y, z];
  const eye = [
    x + Math.sin(a) * Math.cos(e) * away,
    y + Math.sin(e) * away,
    z + Math.cos(a) * Math.cos(e) * away,
  ];
  return { ...frame, eye, target, up: [0, 1, 0], near: 0.1, far: 200 };
}

// Drawn in parts only so a rerun can resume; they need not match the cuts.
const PART_SECONDS = 7;
const SHOTS = Array.from(
  { length: Math.ceil(PERFORMANCE.length / PART_SECONDS) },
  (_, i) => ({
    name: `part-${i + 1}`,
    start: i * PART_SECONDS,
    seconds: Math.min(PART_SECONDS, PERFORMANCE.length - i * PART_SECONDS),
  })
);
const STILLS = CUTS.flatMap(({ from }, i) => {
  const until = (CUTS[i + 1]?.from ?? PERFORMANCE.length) - 0.05;
  return [0.02, 0.5, 1].map((p) => from + (until - from) * p);
});

// A lost WebGL context leaves every later capture black.
const lost = ({ data }) => {
  for (let i = 0; i < data.length; i += 4 * 997) {
    if (data[i] > 8 || data[i + 1] > 8 || data[i + 2] > 8) return false;
  }
  return true;
};

const pad = (n) => String(n).padStart(5, '0');

async function drawShot(browser, thoughts, options, overlay, shot) {
  const folder = path.join(out, kind, shot.name);
  await rm(folder, { recursive: true, force: true });
  await mkdir(folder, { recursive: true });
  const config = {
    ...options,
    ...thoughts.presetPins('Claymation'),
    clayPerformance: true,
  };
  const times =
    shot.stills ??
    Array.from(
      { length: Math.round(shot.seconds * FPS) },
      (_, i) => shot.start + i / FPS
    );
  const bounds = await browser.load({ config, name: shot.name });
  const framed = thoughts.frameThought({ bounds, config, options });
  for (const [i, t] of times.entries()) {
    const frame = await browser.capture(aim(framed, t), t + 0.001);
    if (lost(frame)) throw new Error(`${shot.name}: WebGL context lost`);
    await writeFile(
      path.join(folder, `${pad(i)}.png`),
      await encodeFrame(frame, 'png', overlay)
    );
    if (i % 12 === 11)
      process.stdout.write(`${shot.name} ${i + 1}/${times.length}\n`);
  }
  return folder;
}

// A fresh browser per shot: the GPU drops the context after a few scene loads.
async function renderShot(thoughts, options, overlay, shot, attempt = 1) {
  const folder = path.join(out, kind, shot.name);
  const frames = Math.round(shot.seconds * FPS);
  const done = await readdir(folder).catch(() => []);
  if (reuse && !redo.includes(shot.name) && done.length === frames)
    return folder;
  const browser = await createBrowser(options);
  try {
    return await drawShot(browser, thoughts, options, overlay, shot);
  } catch (error) {
    if (attempt === 3) throw error;
    process.stdout.write(`${error.message}; retrying\n`);
    return renderShot(thoughts, options, overlay, shot, attempt + 1);
  } finally {
    await browser.dispose();
  }
}

async function renderLoader(overlay) {
  const folder = path.join(out, kind, 'loader');
  const count = Math.round(LOADER.seconds * FPS) + LOADER.fade;
  const done = await readdir(folder).catch(() => []);
  if (reuse && !redo.includes('loader') && done.length === count) return folder;
  await rm(folder, { recursive: true, force: true });
  await mkdir(folder, { recursive: true });
  const browser = await createBrowser(
    { ...size, ...LOADER },
    { entry: 'src/dev/tools/cumulus/loaderEntry.js', api: 'clayLoader' }
  );
  try {
    for (let i = 0; i < count; i += 1) {
      const { data } = await browser.capture(null, i / FPS + 0.001);
      await writeFile(
        path.join(folder, `${pad(i)}.png`),
        await encodeFrame(data, 'png', overlay)
      );
    }
  } finally {
    await browser.dispose();
  }
  return folder;
}

// Lays `over` on `under` at `opacity`.
async function blend(under, over, opacity, file) {
  const veil = await sharp(over)
    .removeAlpha()
    .ensureAlpha(opacity)
    .png()
    .toBuffer();
  await sharp(under)
    .composite([{ input: veil }])
    .png()
    .toFile(file);
}

const { options } = await parseCli('still', [
  '--width',
  String(size.width),
  '--height',
  String(size.height),
  '--pixelRatio',
  '1',
  '--overlay',
  '--ig',
  'post',
]);
const overlay = {
  ...overlayFor(sceneIconFile('cumulus'), {
    ...options,
    version: JSON.parse(
      await readFile(path.join(REPO_ROOT, 'package.json'), 'utf8')
    ).version,
  }),
  // Fixed for the whole run, which can cross midnight.
  date: new Date(
    `${value('--date', new Date().toLocaleDateString('sv'))}T12:00`
  ),
};
const { thoughts } = await loadKernel();
const folders = [];
const shots = preview
  ? [{ name: 'stills', stills: STILLS }]
  : SHOTS.filter(({ name }) => !only || only.includes(name));
const began = Date.now();
for (const shot of shots) {
  folders.push(await renderShot(thoughts, options, overlay, shot));
  process.stdout.write(
    `${shot.name} done at ${Math.round((Date.now() - began) / 1000)}s\n`
  );
}

if (preview) {
  const files = (await readdir(folders[0])).sort();
  await sharp({
    create: {
      width: 8 * 219,
      height: Math.ceil(files.length / 8) * 390,
      channels: 3,
      background: '#000',
    },
  })
    .composite(
      await Promise.all(
        files.map(async (file, i) => ({
          input: await sharp(path.join(folders[0], file))
            .resize(216, 384)
            .toBuffer(),
          left: (i % 8) * 219,
          top: Math.floor(i / 8) * 390,
        }))
      )
    )
    .jpeg({ quality: 90 })
    .toFile(path.join(out, 'storyboard.jpg'));
  process.stdout.write(`${path.join(out, 'storyboard.jpg')}\n`);
} else {
  const all = path.join(out, 'sequence');
  await rm(all, { recursive: true, force: true });
  await mkdir(all, { recursive: true });
  const frames = [];
  for (const folder of folders) {
    for (const file of (await readdir(folder)).sort())
      frames.push(path.join(folder, file));
  }
  if (only) {
    for (const [n, file] of frames.entries())
      await copyFile(file, path.join(all, `${pad(n)}.png`));
  } else {
    const loader = await renderLoader(overlay);
    const lead = (await readdir(loader))
      .sort()
      .map((file) => path.join(loader, file));
    const solo = lead.length - LOADER.fade;
    const total = solo + frames.length;
    for (let n = 0; n < total; n += 1) {
      const file = path.join(all, `${pad(n)}.png`);
      if (n < solo) await copyFile(lead[n], file);
      else if (n < lead.length)
        await blend(
          frames[n - solo],
          lead[n],
          1 - (n - solo + 1) / (LOADER.fade + 1),
          file
        );
      else await copyFile(frames[n - solo], file);
    }
  }
  const film = path.join(
    out,
    draft ? 'draft.mp4' : 'cumulus-to-claymation.mp4'
  );
  const { status } = spawnSync(
    'ffmpeg',
    [
      '-y',
      '-loglevel',
      'error',
      '-framerate',
      String(FPS),
      '-i',
      path.join(all, '%05d.png'),
      '-c:v',
      'libx264',
      '-crf',
      '17',
      '-pix_fmt',
      'yuv420p',
      '-movflags',
      '+faststart',
      film,
    ],
    { stdio: 'inherit' }
  );
  if (status !== 0) throw new Error('ffmpeg failed');
  await rm(all, { recursive: true, force: true });
  process.stdout.write(`${film}\n`);
}
process.exit(0);
