#!/usr/bin/env node

/* eslint-disable import/no-extraneous-dependencies, no-await-in-loop, no-restricted-syntax */
// "All My Thoughts Are So Claymation": 47 s, 1440x2560, loops.
//   node scripts/cumulus-film.mjs --preview      one still per shot
//   node scripts/cumulus-film.mjs --draft        a small, quick cut to judge motion
//   node scripts/cumulus-film.mjs                the whole film
// Each shot is written as PNG frames; a finished shot is skipped on a rerun, so
// delete its folder (or pass --redo <shot,shot>) to render it again.
import { spawnSync } from 'node:child_process';
import { copyFile, mkdir, readdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

import {
  PERFORMANCE,
  PRESSES,
} from '../src/modules/cumulus/clayPerformance.mjs';
import createBrowser from './lib/cumulusBrowser.mjs';
import { loadKernel, parseCli } from './lib/cumulusRender.mjs';
import { encodeFrame, overlayFor } from './lib/generatorCli.mjs';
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
const out = path.resolve(value('--out', 'output/cumulus-claymation'));
const size =
  preview || draft
    ? { width: 360, height: 640 }
    : { width: 1440, height: 2560 };
// A draft starts over unless told which shots to redo.
const reuse = !preview && (!draft || args.includes('--redo'));
const kind = (preview && 'preview') || (draft && 'draft') || 'frames';

const view = (azimuth, elevation, zoom, x = 0, y = 0, z = 0) => ({
  cameraAzimuth: azimuth,
  cameraElevation: elevation,
  cameraZoom: zoom,
  cameraPanX: x,
  cameraPanY: y,
  cameraPanZ: z,
});

// Eased travel along a smooth curve through `keys`, spread evenly over the shot.
const move =
  (...keys) =>
  (p) => {
    const at = p * p * (3 - 2 * p) * (keys.length - 1);
    const i = Math.min(Math.floor(at), keys.length - 2);
    const t = at - i;
    const [before, from, to, after] = [i - 1, i, i + 1, i + 2].map(
      (k) => keys[Math.max(0, Math.min(k, keys.length - 1))]
    );
    return Object.fromEntries(
      Object.keys(from).map((key) => {
        const [a, b, c, d] = [before[key], from[key], to[key], after[key]];
        const curve =
          2 * b +
          (c - a) * t +
          (2 * a - 5 * b + 4 * c - d) * t ** 2 +
          (3 * b - a - 3 * c + d) * t ** 3;
        return [key, curve / 2];
      })
    );
  };

const OPEN = view(22, 8, 0.85);
const HERO = view(-38.5, 19, 1.25);
const FACE = view(0, 2, 3.5, -0.48, -0.22);
const HOLE = [-0.4, 0.9, -0.4];

const hold = (at) => () => at;

// One jump closer with every press.
const RAPID = PRESSES.filter((at) => at >= 24);
const punchIn = (p, t) => {
  const i = Math.max(
    0,
    RAPID.findLastIndex((at) => at <= t + 0.01)
  );
  const near = i / (RAPID.length - 1);
  return view(
    (i % 2 ? 14 : -14) * (1 - near * 0.6),
    6 + near * 4,
    1.35 + near * 2.9,
    -0.3 - near * 0.18,
    -0.05 * near
  );
};

// Each shot films the scene's Performance from one second to another. The
// camera is mostly locked and cuts; the clay does the moving. `poses` is new
// pictures per second: 12 holds each for two frames.
const SHOTS = [
  {
    name: 'bare',
    until: PERFORMANCE.frontOn[0],
    poses: 24,
    camera: move(OPEN, HERO),
  },
  {
    name: 'front',
    until: PERFORMANCE.frontOn[1] + 0.25,
    camera: move(HERO, view(5, 4, 1.8, -0.2), view(40, 4, 1.4)),
  },
  {
    name: 'wake',
    until: 10,
    camera: hold(view(0, 0, 5.4, -0.48, -0.3)),
  },
  { name: 'look', until: 11.75, camera: hold(FACE) },
  { name: 'lift', until: 13.75, camera: hold(view(-18, -10, 1.7)) },
  {
    name: 'unimpressed',
    until: 16,
    camera: hold(view(0, 3, 2.5, -0.45, 0.1)),
  },
  { name: 'settle', until: 18, camera: hold(view(-34, 6, 1.45)) },
  { name: 'press', until: 20.25, camera: hold(view(-3, 6, 3.1, -0.48, -0.1)) },
  { name: 'worlds', until: 24.17, camera: hold(view(-20, 8, 1.5)) },
  { name: 'rapid', until: PERFORMANCE.unroll, camera: punchIn },
  { name: 'gone', until: 32.25, camera: hold(view(6, 0, 2.5, -0.45, 0.1)) },
  {
    // The one big move: out through the hole as the halo grows around it.
    name: 'regrow',
    until: PERFORMANCE.gradientsEnd,
    camera: move(
      view(-34, -14, 4.6, ...HOLE),
      view(-24, -12, 2.7, -0.4, 0.7, -0.35),
      view(4, -4, 1.55, -0.3, 0.1),
      view(12, 6, 1.75, -0.3)
    ),
  },
  { name: 'farewell', until: 40.42, camera: hold(FACE) },
  {
    name: 'back',
    until: PERFORMANCE.length,
    camera: move(view(-22, 6, 1.7, -0.3), OPEN),
  },
].map((shot, i, all) => {
  const start = i ? all[i - 1].until : 0;
  return { ...shot, start, seconds: shot.until - start };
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
  const poses = shot.poses ?? 12;
  const count = Math.round(shot.seconds * poses);
  await rm(folder, { recursive: true, force: true });
  await mkdir(folder, { recursive: true });

  const timeOf = (i) => shot.start + i / poses + 0.001;
  const configFor = (i) => ({
    ...options,
    ...thoughts.presetPins('Claymation'),
    clayPerformance: true,
    ...shot.camera(count > 1 ? i / (count - 1) : 0, timeOf(i)),
  });
  const wanted = preview
    ? [0, 0.35, 0.65, 1].map((p) => Math.round(p * (count - 1)))
    : [...Array(count).keys()];
  const bounds = await browser.load({ config: configFor(0), name: shot.name });
  for (const i of wanted) {
    const frame = await browser.capture(
      thoughts.frameThought({ bounds, config: configFor(i), options }),
      timeOf(i)
    );
    if (lost(frame)) throw new Error(`${shot.name}: WebGL context lost`);
    const png = await encodeFrame(frame, 'png', overlay);
    const first = path.join(folder, `${pad(i * (FPS / poses))}.png`);
    await writeFile(first, png);
    for (let held = 1; !preview && held < FPS / poses; held += 1) {
      await copyFile(
        first,
        path.join(folder, `${pad(i * (FPS / poses) + held)}.png`)
      );
    }
    process.stdout.write(`${shot.name} ${i + 1}/${count}\n`);
  }
  return folder;
}

// A fresh browser per shot: the GPU drops the context after a few scene loads.
async function renderShot(thoughts, options, overlay, shot, attempt = 1) {
  const folder = path.join(out, kind, shot.name);
  const poses = shot.poses ?? 12;
  const frames = Math.round(shot.seconds * poses) * (FPS / poses);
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

async function renderLoader() {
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
      await writeFile(path.join(folder, `${pad(i)}.png`), data);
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
const overlay = overlayFor(sceneIconFile('cumulus'), options);
const { thoughts } = await loadKernel();
const folders = [];
const shots = SHOTS.filter(({ name }) => !only || only.includes(name));
const began = Date.now();
for (const shot of shots) {
  folders.push(await renderShot(thoughts, options, overlay, shot));
  process.stdout.write(
    `${shot.name} done at ${Math.round((Date.now() - began) / 1000)}s\n`
  );
}

if (preview) {
  const rows = await Promise.all(
    folders.map(async (folder) =>
      Promise.all(
        (await readdir(folder))
          .sort()
          .map((file) =>
            sharp(path.join(folder, file)).resize(216, 384).toBuffer()
          )
      )
    )
  );
  await sharp({
    create: {
      width: 3 * 900,
      height: Math.ceil(rows.length / 3) * 390,
      channels: 3,
      background: '#000',
    },
  })
    .composite(
      rows.flatMap((tiles, r) =>
        tiles.map((input, i) => ({
          input,
          left: (r % 3) * 900 + i * 219,
          top: Math.floor(r / 3) * 390,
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
    const loader = await renderLoader();
    const lead = (await readdir(loader))
      .sort()
      .map((file) => path.join(loader, file));
    const solo = lead.length - LOADER.fade;
    const total = solo + frames.length;
    for (let n = 0; n < total; n += 1) {
      const file = path.join(all, `${pad(n)}.png`);
      const left = total - n;
      if (n < solo) await copyFile(lead[n], file);
      else if (n < lead.length)
        await blend(
          frames[n - solo],
          lead[n],
          1 - (n - solo + 1) / (LOADER.fade + 1),
          file
        );
      // Dissolves back into the loader's first frame, so the film loops.
      else if (left <= LOADER.fade)
        await blend(
          frames[n - solo],
          lead[0],
          1 - left / (LOADER.fade + 1),
          file
        );
      else await copyFile(frames[n - solo], file);
    }
  }
  const film = path.join(
    out,
    draft ? 'draft.mp4' : 'all-my-thoughts-are-so-claymation.mp4'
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
