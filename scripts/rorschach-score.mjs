/* eslint-disable no-console */
import { spawnSync } from 'node:child_process';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { parseArgs } from 'node:util';

import { REPO_ROOT } from './lib/loadModules.mjs';
import { loadKernel, overridesFromConfig } from './lib/rorschachRender.mjs';
import {
  renderScore,
  scoreNotes,
  scoreSections,
  wavBuffer,
} from './lib/rorschachScore.mjs';

// Scores a zoom video from its own plan: every cell sounds as it first
// appears, over a pad that follows the timeline's sections. Reads the video's
// sidecar, so the score matches the render exactly without touching the GPU.
//
//   node scripts/rorschach-score.mjs --sidecar output/rorschach-zoom/rorschach-zoom-mosaic.json \
//     --video output/rorschach-zoom/rorschach-zoom-mosaic-nofade.mp4 --length 42 \
//     --out output/rorschach-zoom/rorschach-score

const { values: args } = parseArgs({
  options: {
    length: { type: 'string' },
    lufs: { default: '-16', type: 'string' },
    out: { default: 'output/rorschach-zoom/rorschach-score', type: 'string' },
    sidecar: { type: 'string' },
    video: { type: 'string' },
  },
});

if (!args.sidecar) {
  console.error(
    '--sidecar is required: the .json written next to a zoom video'
  );
  process.exit(1);
}

const resolve = (file) => path.resolve(REPO_ROOT, file);
const ffmpeg = (argv) => {
  const run = spawnSync('ffmpeg', ['-hide_banner', '-y', ...argv], {
    encoding: 'utf8',
  });
  if (run.status !== 0) throw new Error(run.stderr);
  return run.stderr;
};

const sidecar = JSON.parse(await readFile(resolve(args.sidecar), 'utf8'));
const options = { ...sidecar.render, fps: sidecar.render.fps ?? 30 };
const sections = scoreSections(options);
const fullLength = sections[sections.length - 1].end;
const length = args.length ? Number(args.length) : fullLength;

const kernel = await loadKernel();
const { harmony, notes } = scoreNotes(kernel, {
  height: options.height,
  length,
  options,
  overridesFor: (config) => overridesFromConfig(kernel, config),
  presets: sidecar.presets,
  width: options.width,
});
console.log(`score: ${notes.length} notes over ${length}s`);

const audio = renderScore({ harmony, notes }, { length });
const base = resolve(args.out);
const wav = `${base}.wav`;
await writeFile(wav, wavBuffer(audio));

const target = `I=${args.lufs}:TP=-1.5:LRA=11`;
const measured = ffmpeg([
  '-i',
  wav,
  '-af',
  `loudnorm=${target}:print_format=json`,
  '-f',
  'null',
  '-',
]);
const stats = JSON.parse(
  measured.slice(measured.lastIndexOf('{'), measured.lastIndexOf('}') + 1)
);
const loudnorm =
  `loudnorm=${target}:measured_I=${stats.input_i}:measured_TP=${stats.input_tp}` +
  `:measured_LRA=${stats.input_lra}:measured_thresh=${stats.input_thresh}` +
  `:offset=${stats.target_offset}:linear=true`;
const mp3 = `${base}.mp3`;
ffmpeg(['-i', wav, '-af', loudnorm, '-ar', '48000', '-b:a', '192k', mp3]);
console.log(`saved ${path.relative(REPO_ROOT, mp3)}`);

if (args.video) {
  const video = resolve(args.video);
  const muxed = video.replace(/\.mp4$/, '-audio.mp4');
  ffmpeg([
    '-i',
    video,
    '-i',
    mp3,
    '-map',
    '0:v',
    '-map',
    '1:a',
    '-c:v',
    'copy',
    '-c:a',
    'aac',
    '-b:a',
    '192k',
    '-shortest',
    '-movflags',
    '+faststart',
    muxed,
  ]);
  console.log(`saved ${path.relative(REPO_ROOT, muxed)}`);
}
