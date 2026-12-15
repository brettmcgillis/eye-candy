/* eslint-disable import/no-extraneous-dependencies, no-await-in-loop, no-console */
import { spawn } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { parseArgs } from 'node:util';
import sharp from 'sharp';

import { REPO_ROOT } from './lib/loadModules.mjs';
import openPage from './lib/pageFilm.mjs';

// Films Aisle 9's guided story for socials, from the running dev server: the
// real page in a disposable Chrome, one frame at a time, plus the soundtrack
// its own audio graph renders. Writes the clip with sound and a silent one.
//
//   node scripts/aisle9-film.mjs            the video, into output/aisle9
//   node scripts/aisle9-film.mjs --sheet    one frame per shot, to review
//   node scripts/aisle9-film.mjs --seconds 8     just the opening
//   node scripts/aisle9-film.mjs --ig post       another overlay preset

const { values: args } = parseArgs({
  options: {
    fps: { default: '30', type: 'string' },
    ig: { default: 'reel', type: 'string' },
    out: { default: 'output/aisle9', type: 'string' },
    seconds: { default: '150', type: 'string' },
    server: { default: 'https://localhost:3000', type: 'string' },
    sheet: { default: false, type: 'boolean' },
    sheetStep: { default: '1.5', type: 'string' },
  },
});

const WIDTH = 1080;
const HEIGHT = 1920;
const SCALE = 2.5;
const MAX_SECONDS = Number(args.seconds);
const DONE = 'document.body.dataset.storyDone === "1"';

const out = path.resolve(REPO_ROOT, args.out);
await mkdir(out, { recursive: true });

const page = await openPage({
  height: HEIGHT / SCALE,
  scale: SCALE,
  url: `${args.server}/aisle9?preset=Night%20Shift&film=1&ig=${args.ig}&noLeva=1`,
  width: WIDTH / SCALE,
});

const run = (command, commandArgs) =>
  new Promise((resolve, reject) => {
    const child = spawn(command, commandArgs, {
      stdio: ['ignore', 'ignore', 'inherit'],
    });
    child.once('error', reject);
    child.once('exit', (code) =>
      code ? reject(new Error(`${command} exited ${code}`)) : resolve()
    );
  });

async function start() {
  await page.waitFor(
    'window.aisle9Film && !document.querySelector(".story-cover")',
    { label: 'the story to load' }
  );
  await page.waitFor(
    '[...document.images].every((image) => image.complete) && document.fonts.status === "loaded"'
  );
  await page.waitFor('!document.querySelector("[class*=loader]")', {
    label: 'the app loader to leave',
  });
  await page.freeze();
  return page.evaluate(
    'window.aisle9Film.restart(); window.aisle9Film.reset(); performance.now()'
  );
}

async function contactSheet() {
  const gap = Number(args.sheetStep);
  const tiles = [];
  for (let t = 0; t < MAX_SECONDS; t += gap) {
    for (let i = 0; i < 10; i += 1) await page.step((gap * 1000) / 10);
    if (await page.evaluate(DONE)) break;
    tiles.push(
      await sharp(await page.screenshot())
        .resize(270)
        .png()
        .toBuffer()
    );
  }
  const columns = 8;
  const rows = 2;
  for (let s = 0; s * columns * rows < tiles.length; s += 1) {
    const part = tiles.slice(s * columns * rows, (s + 1) * columns * rows);
    await sharp({
      create: {
        background: '#222',
        channels: 3,
        height: 490 * Math.ceil(part.length / columns),
        width: 280 * columns,
      },
    })
      .composite(
        part.map((input, i) => ({
          input,
          left: (i % columns) * 280 + 5,
          top: Math.floor(i / columns) * 490 + 5,
        }))
      )
      .png()
      .toFile(path.join(out, `sheet-${s + 1}.png`));
  }
  console.log(`${tiles.length} frames on the sheets in ${out}`);
}

async function film(startedAt) {
  const fps = Number(args.fps);
  const silent = path.join(out, 'aisle9-night-shift-silent.mp4');
  const encoder = spawn(
    'ffmpeg',
    [
      ['-v', 'error', '-y'],
      ['-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(fps)],
      ['-i', '-', '-vf', `scale=${WIDTH}:${HEIGHT}:in_range=pc:out_range=tv`],
      ['-c:v', 'libx264', '-preset', 'slow', '-crf', '17'],
      ['-pix_fmt', 'yuv420p', '-movflags', '+faststart', silent],
    ].flat(),
    { stdio: ['pipe', 'inherit', 'inherit'] }
  );
  const encoded = new Promise((resolve, reject) => {
    encoder.once('error', reject);
    encoder.once('exit', (code) =>
      code ? reject(new Error(`ffmpeg exited ${code}`)) : resolve()
    );
  });

  let frames = 0;
  while (frames < MAX_SECONDS * fps) {
    await page.step(1000 / fps);
    if (await page.evaluate(DONE)) break;
    const image = await page.screenshot({ format: 'jpeg', quality: 97 });
    if (!encoder.stdin.write(image))
      await new Promise((resolve) => {
        encoder.stdin.once('drain', resolve);
      });
    frames += 1;
    if (frames % 60 === 0) console.log(`${(frames / fps).toFixed(0)}s filmed`);
  }
  encoder.stdin.end();
  await encoded;

  const seconds = frames / fps;
  const wav = path.join(out, 'soundtrack.wav');
  const sound = await page.evaluate(
    `window.aisle9Film.renderAudio(${startedAt}, ${seconds})`
  );
  await writeFile(wav, Buffer.from(sound, 'base64'));
  const mixed = path.join(out, 'aisle9-night-shift.mp4');
  // One gain for the whole film, so quiet rooms stay quiet beside the black
  // hole: loudnorm rides every passage up to full volume. The limit sits a
  // little under -1 dBTP to leave room for AAC overshoot.
  const gainDb = 7;
  const limiter = 'alimiter=limit=0.84:attack=5:release=100:level=disabled';
  await run('ffmpeg', [
    ...['-v', 'error', '-y', '-i', silent, '-i', wav],
    ...['-c:v', 'copy', '-af', `volume=${gainDb}dB,${limiter}`],
    ...['-ar', '48000', '-ac', '2', '-c:a', 'aac', '-b:a', '192k', '-shortest'],
    ...['-movflags', '+faststart', mixed],
  ]);
  console.log(`${seconds.toFixed(1)}s video: ${mixed}`);
}

try {
  const startedAt = await start();
  if (args.sheet) await contactSheet();
  else await film(startedAt);
  const errors = page.log.filter(({ type }) =>
    ['error', 'exception'].includes(type)
  );
  errors.slice(0, 10).forEach(({ text }) => console.log('page error:', text));
} finally {
  await page.close();
}
