#!/usr/bin/env node

/* eslint-disable import/no-extraneous-dependencies, no-await-in-loop */
import { spawn } from 'node:child_process';
import {
  mkdir,
  mkdtemp,
  readFile,
  readdir,
  rm,
  stat,
  writeFile,
} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import process from 'node:process';
import sharp from 'sharp';

import {
  RENDER_OPTIONS,
  VIEWS,
  canonicalArgv,
  defaultsFor,
  normalizeOptions,
  optionsFromPreset,
  resolveIgPreset,
  usageFor,
} from '../src/modules/rorschach/renderOptions.mjs';
import {
  parseArgs,
  providedKeys,
  readJsonFlags,
  readPackageVersion,
} from './lib/cliArgs.mjs';
import createFrameSink, {
  transcodeVideo,
  videoOutputs,
} from './lib/frameSink.mjs';
import createProgress, { runStage } from './lib/progress.mjs';
import {
  REPO_ROOT,
  applyOverlay,
  buildTest,
  disposeCapturers,
  fromRaw,
  loadKernel,
  renderFrame,
  rollArgs,
  setGrowth,
} from './lib/rorschachRender.mjs';
import {
  cellIndex,
  groundAt,
  planZoom,
  visibleCells,
} from './lib/rorschachZoom.mjs';
import { writeVideoSidecar } from './lib/videoMetadata.mjs';

const DEFAULTS = defaultsFor('video');

function usage() {
  process.stdout.write(
    `Usage: npm run rorschach:video -- [options]\n${usageFor('video')}`
  );
}

function run(command, args, onProgress) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      stdio: ['ignore', onProgress ? 'pipe' : 'ignore', 'pipe'],
    });

    let stderr = '';
    child.stderr.on('data', (chunk) => {
      stderr += chunk;
    });

    // `-progress pipe:1` emits repeating key=value blocks; `frame=` is the only
    // one we need to drive a bar.
    if (onProgress) {
      let pending = '';
      child.stdout.on('data', (chunk) => {
        pending += chunk;
        const lines = pending.split('\n');
        pending = lines.pop() ?? '';
        lines.forEach((line) => {
          const [key, value] = line.split('=');
          if (key === 'frame') onProgress(Number(value));
        });
      });
    }

    child.on('error', reject);
    child.on('close', (code) =>
      code === 0
        ? resolve()
        : reject(new Error(`${command} exited ${code}\n${stderr.slice(-2000)}`))
    );
  });
}

async function writeVideoMetadata(out, options, presets) {
  let resolvedSeed = options.batch;
  if (typeof resolvedSeed !== 'number') {
    resolvedSeed =
      options.mode === 'montage' ? null : (presets[0]?.seed ?? null);
  }
  return writeVideoSidecar(out, {
    presets,
    render: { ...options, seed: resolvedSeed },
  });
}

// Encodes are the one step with no natural per-item output — a minute of
// silence on a long clip — so every ffmpeg call reports frames against the
// total the caller already knows it asked for.
async function encode(args, { label, totalFrames }) {
  const progress = createProgress(label, totalFrames);
  await run('ffmpeg', ['-progress', 'pipe:1', '-nostats', ...args], (frame) =>
    progress.update(frame)
  );
  progress.done(`${label} complete`);
}

// iOS hardware H.264 decode has no software fallback in Safari, and in
// practice refuses to touch a frame taller or wider than this regardless of
// what the H.264 level spec allows — a custom render above it played on every
// desktop browser but not a single iPhone.
const MAX_VIDEO_DIMENSION = 3840;

// yuv420p needs even dimensions, and the scale filter guards against an odd
// --width slipping through. The first scale only engages once a dimension
// clears MAX_VIDEO_DIMENSION, so ordinary renders pass through untouched.
const SIZE_FILTER =
  `scale='min(iw,${MAX_VIDEO_DIMENSION})':'min(ih,${MAX_VIDEO_DIMENSION})':` +
  `force_original_aspect_ratio=decrease,scale=trunc(iw/2)*2:trunc(ih/2)*2`;
const ENCODE_FILTER = `${SIZE_FILTER},format=yuv420p`;

// Cuts: the concat demuxer with a duration per entry.
//
// Two things here are load-bearing. The frame rate is set with an `fps` filter
// rather than `-r`, because `-r` on a concat stream resamples the timestamps
// and stretched a 6s clip to 8s; and the list must NOT repeat the final file,
// the usual concat idiom — with an `fps` filter that duplicate is handed a full
// `hold` of its own and adds a phantom shot. (`-vsync` is also gone: ffmpeg 8
// rejects it outright.)
async function encodeCuts(files, { fps, hold, out, tmp }) {
  const list = files
    .map((file) => `file '${file.replace(/'/g, "'\\''")}'\nduration ${hold}`)
    .join('\n');
  const listPath = path.join(tmp, 'list.txt');
  await writeFile(listPath, `${list}\n`);

  try {
    await encode(
      [
        '-y',
        '-f',
        'concat',
        '-safe',
        '0',
        '-i',
        listPath,
        '-vf',
        `${SIZE_FILTER},fps=${fps},format=yuv420p`,
        '-c:v',
        'libx264',
        '-crf',
        '17',
        '-preset',
        'slow',
        // moov atom up front: iOS Safari refuses to play a progressively
        // fetched mp4 whose index is only written after encoding finishes.
        '-movflags',
        '+faststart',
        out,
      ],
      { label: 'encoding', totalFrames: Math.round(files.length * hold * fps) }
    );
  } finally {
    await rm(listPath, { force: true });
  }
}

// Crossfades: chain one xfade per gap. Each still is decoded for hold+cross
// seconds so there is material to fade into, which puts every transition at a
// clean multiple of `hold`.
async function encodeCrossfade(files, { crossfade, fps, hold, out }) {
  const clip = hold + crossfade;
  const inputs = files.flatMap((file) => [
    '-loop',
    '1',
    '-t',
    String(clip),
    '-i',
    file,
  ]);

  const steps = files.map((unused, i) => `[${i}:v]setsar=1[s${i}]`);
  let last = '[s0]';
  files.slice(1).forEach((unused, index) => {
    const label = `[x${index}]`;
    steps.push(
      `${last}[s${index + 1}]xfade=transition=fade:duration=${crossfade}` +
        `:offset=${((index + 1) * hold).toFixed(3)}${label}`
    );
    last = label;
  });
  steps.push(`${last}${ENCODE_FILTER}[v]`);

  await encode(
    [
      '-y',
      ...inputs,
      '-filter_complex',
      steps.join(';'),
      '-map',
      '[v]',
      '-r',
      String(fps),
      '-c:v',
      'libx264',
      '-crf',
      '17',
      '-preset',
      'slow',
      // moov atom up front: iOS Safari refuses to play a progressively
      // fetched mp4 whose index is only written after encoding finishes.
      '-movflags',
      '+faststart',
      out,
    ],
    {
      label: 'encoding',
      totalFrames: Math.round((files.length * hold + crossfade) * fps),
    }
  );
}

async function collectExisting(dir, view) {
  const entries = await readdir(dir, { withFileTypes: true });
  return entries
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort((a, b) => Number(a) - Number(b))
    .map((name) => path.join(dir, name, `${view}.png`));
}

async function renderStills(kernel, { options, renderOptions, roll, tmp }) {
  if (options.in) {
    const dir = path.resolve(REPO_ROOT, String(options.in));
    const files = await runStage('collecting existing stills', () =>
      collectExisting(dir, options.view)
    );
    process.stdout.write(`  collected ${files.length} stills from ${dir}\n`);
    return { files, presets: [] };
  }

  const files = [];
  const presets = [];
  const persistent = typeof options.stillsOut === 'string';
  const progress = createProgress('rendering stills', options.count);
  for (let i = 0; i < options.count; i += 1) {
    const seed =
      typeof options.batch === 'number'
        ? kernel.seedAt(options.batch, i)
        : kernel.randomSeed();
    progress.log(`test ${i + 1}/${options.count}: generating seed ${seed}`);

    const config = kernel.rollTestConfig(seed, roll);
    presets.push(config);
    const test = buildTest(kernel, config, options);
    const raster = await renderFrame(kernel, {
      config,
      options: renderOptions,
      test,
      view: options.view,
    });
    const image =
      options.imageFormat === 'webp'
        ? await sharp(raster).webp({ lossless: true }).toBuffer()
        : raster;
    const outputDir = persistent ? path.join(tmp, String(seed)) : tmp;
    const file = path.join(
      outputDir,
      persistent
        ? `${options.view}.${options.imageFormat}`
        : `still-${String(i).padStart(5, '0')}.${options.imageFormat}`
    );
    await mkdir(outputDir, { recursive: true });
    if (persistent) {
      await writeFile(
        path.join(outputDir, 'props.json'),
        `${JSON.stringify({ preset: config, render: options }, null, 2)}\n`
      );
    }
    await writeFile(file, image);
    files.push(file);
    progress.update(i + 1);
  }
  progress.done('rendered stills');
  return { files, presets };
}

async function renderTurntable(kernel, { options, roll, sink }) {
  const seed =
    typeof options.batch === 'number' ? options.batch : kernel.randomSeed();
  const config = kernel.rollTestConfig(seed, roll);
  const test = buildTest(kernel, config, options);
  const total = Math.round(options.hold * options.fps * options.turns);
  process.stdout.write(
    `rendering turntable: test ${seed}, ${options.turns} turns, ${total} frames\n`
  );
  const progress = createProgress('rendering frames', total);

  for (let frame = 0; frame < total; frame += 1) {
    const azimuth = (frame / (options.hold * options.fps)) * Math.PI * 2;
    await sink.write(
      await renderFrame(kernel, {
        config,
        eye: kernel.orbitEye(azimuth, 0, options.distance),
        options,
        output: 'raw',
        test,
      })
    );
    progress.update(frame + 1);
  }
  progress.done('rendered frames');
  return { presets: [config], totalFrames: total };
}

async function renderGrowth(kernel, { options, renderOptions, roll, sink }) {
  const first =
    typeof options.batch === 'number' ? options.batch : kernel.randomSeed();
  const framesPerTest = Math.max(2, Math.round(options.hold * options.fps));
  const views = options.growthView === 'all' ? VIEWS : [options.growthView];
  const grid =
    options.growthView === 'all' && options.growthPresentation === 'grid';
  const cellWidth = Math.floor(renderOptions.width / 2);
  const cellHeight = Math.floor(renderOptions.height / 2);
  const cellOptions = {
    ...renderOptions,
    height: cellHeight,
    overlay: false,
    width: cellWidth,
  };
  const framesPerViewSet = grid ? framesPerTest : framesPerTest * views.length;
  const total = framesPerViewSet * options.count;
  const progress = createProgress('rendering growth', total);
  const presets = [];

  process.stdout.write(
    `rendering growth: ${options.count} tests, ${options.hold}s each, ` +
      `${options.growthView} view${grid ? ' grid' : ''}, ${total} frames\n`
  );

  let frame = 0;
  // The ink's clock, advanced off the output frame index so it runs
  // continuously through the whole clip rather than restarting per test or per
  // view. Growth drives the stroke geometry and this drives the watercolour
  // field; they are independent, so a growth video can have both moving at once
  // — which without this it cannot, because `inkPatternTime` would sit at its
  // default for every frame and the blot would be identical throughout.
  //
  // Same form as renderBreathe uses, and deliberately keyed on `frame` rather
  // than the per-test `localFrame`: it is one video, so it gets one clock.
  const withInkClock = (base) => ({
    ...base,
    inkPatternTime:
      options.inkPatternTime + (frame / options.fps) * options.inkPatternSpeed,
  });

  const sourceRoot =
    typeof options.stillsOut === 'string'
      ? path.resolve(REPO_ROOT, options.stillsOut)
      : null;

  for (let testIndex = 0; testIndex < options.count; testIndex += 1) {
    const config = kernel.rollTestConfig(kernel.seedAt(first, testIndex), roll);
    presets.push(config);
    const test = buildTest(kernel, config, options);
    progress.log(
      `test ${testIndex + 1}/${options.count}: generated seed ${config.seed}`
    );
    let finalFrame = null;

    if (grid) {
      for (let localFrame = 0; localFrame < framesPerTest; localFrame += 1) {
        setGrowth(test, localFrame / (framesPerTest - 1));
        const cells = [];
        for (let viewIndex = 0; viewIndex < views.length; viewIndex += 1) {
          const view = views[viewIndex];
          cells.push({
            input: await renderFrame(kernel, {
              config,
              options: withInkClock(cellOptions),
              output: 'raw',
              test,
              view,
            }),
            left: (viewIndex % 2) * cellWidth,
            // Each cell arrives as pixels rather than a PNG, so sharp is told
            // their shape instead of reading it out of a header it would first
            // have had to decode.
            raw: { channels: 4, height: cellHeight, width: cellWidth },
            top: Math.floor(viewIndex / 2) * cellHeight,
          });
        }
        const composite = sharp({
          create: {
            background: { alpha: 1, b: 0, g: 0, r: 0 },
            channels: 4,
            height: renderOptions.height,
            width: renderOptions.width,
          },
        }).composite(cells);
        finalFrame = await applyOverlay(composite, renderOptions, 'raw');
        await sink.write(finalFrame);
        frame += 1;
        progress.update(frame);
      }
    } else {
      for (let viewIndex = 0; viewIndex < views.length; viewIndex += 1) {
        const view = views[viewIndex];
        for (let localFrame = 0; localFrame < framesPerTest; localFrame += 1) {
          setGrowth(test, localFrame / (framesPerTest - 1));
          finalFrame = await renderFrame(kernel, {
            config,
            options: withInkClock(renderOptions),
            output: 'raw',
            test,
            view,
          });
          await sink.write(finalFrame);
          frame += 1;
          progress.update(frame);
        }
      }
    }

    if (sourceRoot && finalFrame) {
      const outputDir = path.join(sourceRoot, String(config.seed));
      // The kept still is the only thing in this mode that becomes a file, so
      // it is the only thing that gets encoded.
      const page = fromRaw(finalFrame, renderOptions);
      const image =
        options.imageFormat === 'webp'
          ? await page.webp({ lossless: true }).toBuffer()
          : await page.png().toBuffer();
      await mkdir(outputDir, { recursive: true });
      await Promise.all([
        writeFile(path.join(outputDir, `final.${options.imageFormat}`), image),
        writeFile(
          path.join(outputDir, 'props.json'),
          `${JSON.stringify(
            {
              preset: config,
              render: { ...options, seed: first },
              sequence: { index: testIndex, total: options.count },
            },
            null,
            2
          )}\n`
        ),
      ]);
      progress.log(`saved test ${config.seed}: ${outputDir}`);
    }
  }
  progress.done('rendered growth');
  return { presets, totalFrames: total };
}

const HERO_LOOK_KEYS = [
  'bloom',
  'bloomRadius',
  'bloomStrength',
  'bloomThreshold',
  'flatten',
  'flattenAxis',
  'flattenEnabled',
];

function heroLook(hero) {
  const fromPreset = optionsFromPreset(hero, 'video');
  return Object.fromEntries(
    HERO_LOOK_KEYS.filter((key) => key in fromPreset).map((key) => [
      key,
      fromPreset[key],
    ])
  );
}

const tierSize = (tier) => ({ height: tier.height, width: tier.width });

const MOSAIC_SUBSAMPLE = 4;

// The mosaic preset, grown and rendered once, then read back as the mean
// colour under each cell of the camera the pull-back settles on.
async function mosaicSampler(kernel, { camera, mosaic, renderOptions }) {
  const options = { ...renderOptions, ...heroLook(mosaic), overlay: false };
  const test = buildTest(kernel, mosaic, options);
  setGrowth(test, 1);
  const raw = await renderFrame(kernel, {
    config: mosaic,
    options,
    output: 'raw',
    test,
    view: 'front',
  });
  const side = Math.round(camera.across) * MOSAIC_SUBSAMPLE;
  const pixels = await sharp(raw, {
    raw: { channels: 4, height: options.height, width: options.width },
  })
    .resize(side, side, { fit: 'fill' })
    .raw()
    .toBuffer();
  const toPixel = (cell, centre) =>
    ((cell - centre) / camera.across + 0.5) * side;
  return (i, j) => {
    const x0 = Math.round(toPixel(i - 0.5, camera.cx));
    const x1 = Math.round(toPixel(i + 0.5, camera.cx));
    const y0 = Math.round(toPixel(j - 0.5, camera.cy));
    const y1 = Math.round(toPixel(j + 0.5, camera.cy));
    if (x1 <= 0 || y1 <= 0 || x0 >= side || y0 >= side) return null;
    const sum = [0, 0, 0];
    let count = 0;
    for (let y = Math.max(0, y0); y < Math.min(side, y1); y += 1) {
      for (let x = Math.max(0, x0); x < Math.min(side, x1); x += 1) {
        const n = (y * side + x) * 4;
        sum[0] += pixels[n];
        sum[1] += pixels[n + 1];
        sum[2] += pixels[n + 2];
        count += 1;
      }
    }
    return sum.map((value) => Math.round(value / count));
  };
}

const rgbHex = (rgb) =>
  `#${rgb.map((value) => value.toString(16).padStart(2, '0')).join('')}`;

// How far a tile is pulled toward its mosaic colour: none at the size cells
// have before the pull-back, MOSAIC_PULL once they reach the mosaic's size.
// Without it the lines, not the grounds, set a small cell's colour and the
// mosaic never reads.
const MOSAIC_PULL = 0.6;

function mosaicPull(cellHeight, startHeight, endHeight) {
  const u =
    Math.log(startHeight / cellHeight) / Math.log(startHeight / endHeight);
  const t = Math.min(1, Math.max(0, u));
  return MOSAIC_PULL * t * t * (3 - 2 * t);
}

function tint(tile, rgb, weight) {
  const out = Buffer.allocUnsafe(tile.length);
  for (let n = 0; n < tile.length; n += 4) {
    out[n] = tile[n] + (rgb[0] - tile[n]) * weight;
    out[n + 1] = tile[n + 1] + (rgb[1] - tile[n + 1]) * weight;
    out[n + 2] = tile[n + 2] + (rgb[2] - tile[n + 2]) * weight;
    out[n + 3] = tile[n + 3];
  }
  return out;
}

class ByteCache {
  constructor(budget) {
    this.budget = budget;
    this.bytes = 0;
    this.entries = new Map();
  }

  get(key) {
    const value = this.entries.get(key);
    if (value === undefined) return undefined;
    this.entries.delete(key);
    this.entries.set(key, value);
    return value;
  }

  set(key, value) {
    if (this.entries.has(key)) this.bytes -= this.entries.get(key).length;
    this.entries.delete(key);
    this.entries.set(key, value);
    this.bytes += value.length;
    while (this.bytes > this.budget && this.entries.size > 1) {
      const [oldest, evicted] = this.entries.entries().next().value;
      this.entries.delete(oldest);
      this.bytes -= evicted.length;
    }
  }
}

function blit(frame, frameWidth, frameHeight, tile, rect) {
  const width = rect.right - rect.left;
  const x0 = Math.max(0, rect.left);
  const x1 = Math.min(frameWidth, rect.right);
  const y0 = Math.max(0, rect.top);
  const y1 = Math.min(frameHeight, rect.bottom);
  for (let y = y0; y < y1; y += 1) {
    const source = ((y - rect.top) * width + (x0 - rect.left)) * 4;
    tile.copy(frame, (y * frameWidth + x0) * 4, source, source + (x1 - x0) * 4);
  }
}

function blend(a, b, weight) {
  const out = Buffer.allocUnsafe(a.length);
  for (let n = 0; n < a.length; n += 1) {
    out[n] = a[n] + (b[n] - a[n]) * weight;
  }
  return out;
}

// "zoom" — one test grows full-frame, then the camera pulls back to show it was
// one cell of a grid, again and again, then pans across an endless field of
// cells. Every cell is its own roll, seeded from its grid position.
//
// Building a test costs about a second and switching the capturer to another
// test costs ~150ms, while re-rendering the same test is ~20ms. So the mode is
// cell-major: plan every frame first, then build each cell once and render
// every tile it will ever need (one per size tier and growth step) to disk,
// then composite the frames from those tiles.
async function renderZoom(kernel, { options, renderOptions, roll, sink }) {
  const { width, height } = renderOptions;
  const { cells, layersFor, ordered, tierList, timeline, total } = planZoom(
    options,
    { height, width }
  );
  const hero = options.zoomHero;
  const mosaicGround = options.zoomMosaic
    ? await mosaicSampler(kernel, {
        camera: timeline.settled,
        mosaic: options.zoomMosaic,
        renderOptions: {
          ...renderOptions,
          ...tierSize(tierList[1] ?? tierList[0]),
        },
      })
    : () => null;
  let first = options.batch;
  if (typeof first !== 'number') first = hero?.seed ?? kernel.randomSeed();

  const mosaicColors = new Map();
  cells.forEach((cell) => {
    const rgb = mosaicGround(cell.i, cell.j);
    if (rgb) mosaicColors.set(cell.id, rgb);
  });

  const tileCount = ordered.reduce(
    (sum, cell) =>
      sum + [...cell.tiles.values()].reduce((n, steps) => n + steps.size, 0),
    0
  );
  process.stdout.write(
    `rendering zoom: ${timeline.duration.toFixed(1)}s, ${total} frames, ` +
      `${ordered.length} cells, ${tileCount} tiles\n`
  );

  const keepTiles = typeof options.zoomTiles === 'string';
  const tileDir = keepTiles
    ? path.resolve(REPO_ROOT, options.zoomTiles)
    : await mkdtemp(path.join(os.tmpdir(), 'rorschach-zoom-'));
  if (keepTiles) await mkdir(tileDir, { recursive: true });
  const hasTile = async (file, tier) => {
    try {
      return (await stat(file)).size === tier.width * tier.height * 4;
    } catch {
      return false;
    }
  };
  const tilePath = (id, k, step) =>
    path.join(tileDir, `${id}-${k}-${step}.raw`);
  const presets = [];

  try {
    const tileProgress = createProgress('rendering tiles', tileCount);
    let rendered = 0;
    for (let c = 0; c < ordered.length; c += 1) {
      const cell = ordered[c];
      const config =
        cell.id === 0 && hero
          ? hero
          : kernel.rollTestConfig(kernel.seedAt(first, cell.id), {
              ...roll,
              ground:
                options.zoomGround === 'field'
                  ? {
                      backgroundColor: mosaicColors.has(cell.id)
                        ? rgbHex(mosaicColors.get(cell.id))
                        : groundAt(
                            cell.i,
                            cell.j,
                            first,
                            kernel,
                            hero?.backgroundColor ?? null
                          ),
                    }
                  : null,
            });
      presets.push(config);
      const missing = new Map();
      const tierKeys = [...cell.tiles.keys()].sort((a, b) => a - b);
      for (let t = 0; t < tierKeys.length; t += 1) {
        const k = tierKeys[t];
        const steps = [...cell.tiles.get(k)].sort((a, b) => a - b);
        const flags = await Promise.all(
          steps.map((step) => hasTile(tilePath(cell.id, k, step), tierList[k]))
        );
        const todo = steps.filter((step, n) => !flags[n]);
        rendered += steps.length - todo.length;
        if (todo.length > 0) missing.set(k, todo);
      }
      tileProgress.update(rendered);
      if (c % 100 === 0) {
        tileProgress.log(
          `cell ${c + 1}/${ordered.length}, rss ${Math.round(
            process.memoryUsage().rss / 1024 ** 2
          )}MB`
        );
      }
      if (missing.size === 0) {
        // eslint-disable-next-line no-continue
        continue;
      }
      const cellOptions =
        cell.id === 0 && hero
          ? { ...renderOptions, ...heroLook(hero) }
          : renderOptions;
      const test = buildTest(kernel, config, cellOptions);
      const tiers = [...missing.keys()];
      for (let t = 0; t < tiers.length; t += 1) {
        const k = tiers[t];
        const tier = tierList[k];
        const tierOptions = {
          ...cellOptions,
          height: tier.height,
          overlay: false,
          width: tier.width,
        };
        const steps = missing.get(k);
        for (let n = 0; n < steps.length; n += 1) {
          const step = steps[n];
          setGrowth(test, step / tier.steps);
          const raw = await renderFrame(kernel, {
            config,
            options: tierOptions,
            output: 'raw',
            test,
            view: 'front',
          });
          await writeFile(tilePath(cell.id, k, step), raw);
          rendered += 1;
          tileProgress.update(rendered);
        }
      }
    }
    tileProgress.done('rendered tiles');

    const tiles = new ByteCache(1.5 * 1024 ** 3);
    const sized = new ByteCache(1024 ** 3);
    const tileFor = async (id, { step, tier }) => {
      const key = `${id}-${tier.k}-${step}`;
      let data = tiles.get(key);
      if (!data) {
        data = await readFile(tilePath(id, tier.k, step));
        tiles.set(key, data);
      }
      return data;
    };
    const sizedFor = async (id, layer, w, h) => {
      const key = `${id}-${layer.tier.k}-${layer.step}-${w}x${h}`;
      let data = sized.get(key);
      if (!data) {
        const source = await tileFor(id, layer);
        data =
          layer.tier.width === w && layer.tier.height === h
            ? source
            : await sharp(source, {
                raw: {
                  channels: 4,
                  height: layer.tier.height,
                  width: layer.tier.width,
                },
              })
                .resize(w, h, { fit: 'fill' })
                .raw()
                .toBuffer();
        sized.set(key, data);
      }
      return data;
    };

    const frameProgress = createProgress('compositing frames', total);
    const frameBuffer = Buffer.alloc(width * height * 4);
    for (let frame = 0; frame < total; frame += 1) {
      const camera = timeline.at(frame / options.fps);
      frameBuffer.fill(0);
      const placed = await Promise.all(
        visibleCells(camera, width, height).map(async (rect) => {
          const cell = cells.get(cellIndex(rect.i, rect.j));
          const w = rect.right - rect.left;
          const h = rect.bottom - rect.top;
          const layers = layersFor(cell, rect, frame);
          const images = await Promise.all(
            layers.map((layer) => sizedFor(cell.id, layer, w, h))
          );
          const tile =
            images.length === 1
              ? images[0]
              : blend(images[0], images[1], layers[1].weight);
          const target = mosaicColors.get(cell.id);
          const pull = target
            ? mosaicPull(
                h,
                height / options.zoomFactor ** options.zoomLevels,
                height / options.zoomPullbackAcross
              )
            : 0;
          return { rect, tile: pull > 0 ? tint(tile, target, pull) : tile };
        })
      );
      placed.forEach(({ rect, tile }) =>
        blit(frameBuffer, width, height, tile, rect)
      );
      const composed = await applyOverlay(
        fromRaw(frameBuffer, renderOptions),
        renderOptions,
        'raw'
      );
      if (camera.fade > 0) {
        const keep = 1 - camera.fade;
        for (let n = 0; n < composed.length; n += 4) {
          composed[n] *= keep;
          composed[n + 1] *= keep;
          composed[n + 2] *= keep;
        }
      }
      await sink.write(composed);
      frameProgress.update(frame + 1);
    }
    frameProgress.done('composited frames');
  } finally {
    if (!keepTiles) await rm(tileDir, { force: true, recursive: true });
  }
  return { presets, totalFrames: total };
}

// "breathe" — one test, one view, and the classic pattern evolving underneath
// it. The camera never moves; the picture changes because the field driving the
// ink is changing, which is the whole point of the pattern layer.
//
// Every frame rebuilds and re-settles the sim from a clean sheet at that
// frame's pattern time. That is deliberate: it costs a settle per frame, but it
// makes each frame a pure function of (seed, patternTime), so the clip is
// reproducible and a dropped frame cannot desynchronise the rest.
async function renderBreathe(kernel, { options, roll, sink }) {
  const seed =
    typeof options.batch === 'number' ? options.batch : kernel.randomSeed();
  const config = kernel.rollTestConfig(seed, roll);
  const test = buildTest(kernel, config, options);
  const total = Math.round(options.hold * options.fps);

  if (!options.ink) {
    process.stdout.write(
      'breathe renders the watercolour layer evolving; pass --ink or the frames will be identical\n'
    );
  }
  process.stdout.write(
    `rendering breathe: test ${seed}, ${options.hold}s, ${total} frames\n`
  );
  const progress = createProgress('rendering frames', total);

  for (let frame = 0; frame < total; frame += 1) {
    await sink.write(
      await renderFrame(kernel, {
        config,
        options: {
          ...options,
          inkPatternTime:
            options.inkPatternTime +
            (frame / options.fps) * options.inkPatternSpeed,
        },
        output: 'raw',
        test,
        view: options.view,
      })
    );
    progress.update(frame + 1);
  }
  progress.done('rendered frames');
  return { presets: [config], totalFrames: total };
}

async function renderCinematic(kernel, { options, roll, sink }) {
  const first =
    typeof options.batch === 'number' ? options.batch : kernel.randomSeed();
  const total = Math.round(options.hold * options.fps * options.systems);
  process.stdout.write(
    `rendering cinematic: ${options.systems} systems, ${total} frames\n`
  );

  const progress = createProgress('rendering frames', total);
  const presets = [];
  let currentIndex = -1;
  let config = null;
  let test = null;

  for (let frame = 0; frame < total; frame += 1) {
    const state = kernel.cinematicState(frame / options.fps, {
      secondsPerSystem: options.hold,
    });

    // Each system is generated once, on the frame its half-revolution starts;
    // every later frame only moves the reveal cursor and the camera.
    if (state.systemIndex !== currentIndex) {
      currentIndex = state.systemIndex;
      config = kernel.rollTestConfig(kernel.seedAt(first, currentIndex), roll);
      presets.push(config);
      test = buildTest(kernel, config, options);
      progress.log(`system ${currentIndex + 1}: generated seed ${config.seed}`);
    }

    setGrowth(test, state.growth);
    await sink.write(
      await renderFrame(kernel, {
        config,
        eye: kernel.orbitEye(state.azimuth, 0, options.distance),
        // Cinematic drives the squash itself, so it enables it too — otherwise
        // the animated value is gated off by a toggle the mode never asked
        // about.
        options: {
          ...options,
          flatten: state.flatten,
          flattenEnabled: true,
        },
        output: 'raw',
        test,
      })
    );
    progress.update(frame + 1);
  }
  progress.done('rendered frames');
  return { presets, totalFrames: total };
}

async function main() {
  const args = parseArgs(canonicalArgv(process.argv.slice(2)), DEFAULTS);
  if (args.help) {
    usage();
    return;
  }
  const validated = normalizeOptions(
    'video',
    await readJsonFlags(args, RENDER_OPTIONS)
  );
  // Read before defaults are merged: a typed flag is a pin, an absent one is
  // left to the dice. Same rule the stills CLI and the workbench apply.
  const typed = providedKeys(args);
  const options = {
    ...validated,
    ig: resolveIgPreset(validated.ig),
    version: await readPackageVersion(),
  };
  // Metadata and log lines describe the requested size; only the actual
  // render calls see it multiplied by pixelRatio, so "Roll variations" reloads
  // the base width/height rather than compounding the ratio.
  const renderOptions = {
    ...options,
    width: Math.round(options.width * options.pixelRatio),
    height: Math.round(options.height * options.pixelRatio),
  };
  const outputs = videoOutputs(
    options,
    path.resolve(REPO_ROOT, String(options.out))
  );
  const out =
    outputs.find(({ format }) => format === 'mp4')?.file ??
    outputs[0].file.replace(/\.webm$/u, '.mp4');
  await mkdir(path.dirname(out), { recursive: true });
  process.stdout.write(
    `rorschach video: mode ${options.mode}, ${options.width}x${options.height} at ${options.pixelRatio}x, ` +
      `${options.fps}fps, renderer ${options.renderer}, ` +
      `overlay ${options.overlay ? 'on' : 'off'}\n` +
      `output: ${outputs.map(({ file }) => file).join(', ')}\n`
  );

  const kernel = await runStage('loading the Rorschach kernel', loadKernel);
  const roll = rollArgs(kernel, { options, typed });
  const persistentStills =
    options.mode === 'montage' &&
    !options.in &&
    typeof options.stillsOut === 'string';
  // Only a stills montage still puts anything on disk before encoding: it is a
  // set of images with a duration each, which is the concat demuxer's job. The
  // frame-sequence modes pipe straight into ffmpeg and need no scratch space at
  // all — a 900-frame clip used to leave several gigabytes of PNGs behind it.
  let tmp = null;
  if (persistentStills) {
    tmp = path.resolve(REPO_ROOT, options.stillsOut);
    await rm(tmp, { force: true, recursive: true });
    await mkdir(tmp, { recursive: true });
  } else if (options.mode === 'montage') {
    tmp = await mkdtemp(path.join(os.tmpdir(), 'rorschach-'));
  }

  try {
    let presets;
    if (options.mode === 'montage') {
      const rendered = await renderStills(kernel, {
        options,
        renderOptions,
        roll,
        tmp,
      });
      const { files } = rendered;
      presets = rendered.presets;
      if (files.length === 0) throw new Error('no stills to stitch');

      process.stdout.write(
        `encoding video: ${files.length} stills at ${options.fps}fps, ` +
          `${options.hold}s hold, ${options.crossfade}s crossfade\n`
      );
      if (options.crossfade > 0 && files.length > 1) {
        await encodeCrossfade(files, {
          crossfade: options.crossfade,
          fps: options.fps,
          hold: options.hold,
          out,
        });
      } else {
        await encodeCuts(files, {
          fps: options.fps,
          hold: options.hold,
          out,
          tmp,
        });
      }
    } else {
      // The frame sequence goes straight into ffmpeg rather than through a temp
      // directory of PNGs, so encoding happens while the next frame renders and
      // there is no second pass over the clip at the end.
      const sink = createFrameSink({
        fps: options.fps,
        height: renderOptions.height,
        out,
        width: renderOptions.width,
      });
      let rendered;
      try {
        if (options.mode === 'breathe') {
          rendered = await renderBreathe(kernel, {
            options: renderOptions,
            roll,
            sink,
          });
        } else if (options.mode === 'growth') {
          rendered = await renderGrowth(kernel, {
            options,
            renderOptions,
            roll,
            sink,
          });
        } else if (options.mode === 'zoom') {
          rendered = await renderZoom(kernel, {
            options,
            renderOptions,
            roll,
            sink,
          });
        } else if (options.mode === 'turntable') {
          rendered = await renderTurntable(kernel, {
            options: renderOptions,
            roll,
            sink,
          });
        } else {
          rendered = await renderCinematic(kernel, {
            options: renderOptions,
            roll,
            sink,
          });
        }
      } finally {
        // Closed on the failure path too, or a thrown render leaves ffmpeg
        // holding an open pipe and the process never exits.
        await runStage('finishing encode', () => sink.finish());
      }
      presets = rendered.presets;
    }

    // Every mode encodes the MP4 first; the other formats come from it.
    await Promise.all(
      outputs
        .filter(({ format }) => format !== 'mp4')
        .map(({ file, format }) =>
          runStage(`encoding ${format}`, () =>
            transcodeVideo(out, file, format)
          )
        )
    );
    const metadataPath = await writeVideoMetadata(
      outputs[0].file,
      options,
      presets
    );
    if (!outputs.some(({ file }) => file === out))
      await rm(out, { force: true });
    process.stdout.write(
      `saved video: ${outputs.map(({ file }) => file).join(', ')}\n`
    );
    process.stdout.write(`saved metadata: ${metadataPath}\n`);
  } finally {
    await disposeCapturers();
    if (tmp && !persistentStills) {
      await runStage('removing temporary frames', () =>
        rm(tmp, { force: true, recursive: true })
      );
    }
  }
}

main().catch((error) => {
  process.stderr.write(`${error.stack ?? error}\n`);
  process.exitCode = 1;
});
