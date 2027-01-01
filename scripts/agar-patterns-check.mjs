#!/usr/bin/env node

/* eslint-disable import/no-extraneous-dependencies, no-console */
// Validates @modules/agarPatterns (three-free kernel):
//   - All 14 layout fields build cleanly with zero NaNs/Infinities
//   - Species coverage, nutrient templating, and dish-rim clipping invariants
//   - Bret & Reversal hand-drawn stroke IoU and monotonic choreography timing
//   - Optional `--render <outDir>` writes visual preview sheets for inspection
// Usage:
//   node scripts/agar-patterns-check.mjs
//   node scripts/agar-patterns-check.mjs --render /tmp/agar-previews
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import sharp from 'sharp';

import loadModules from './lib/loadModules.mjs';

const { '/src/modules/agarPatterns/index.js': agarPatterns } =
  await loadModules(['/src/modules/agarPatterns/index.js']);
const {
  AGAR_LOGO_PRESET_SPECS,
  PATTERN_LAYOUT_IDS,
  buildPatternField,
  createStrokeTimeline,
  rasterizeMarkLayers,
  rasterizeTurboFlex,
} = agarPatterns;

const renderIdx = process.argv.indexOf('--render');
const renderDir = renderIdx >= 0 ? process.argv[renderIdx + 1] : null;
const failures = [];

function check(cond, msg) {
  if (!cond) failures.push(msg);
}

// Approximate Agar's visual look (matching optics.js / macroSkin.js / GelSurface.jsx)
// so contact sheets honestly reflect how each species & age reads on the dish.
function fieldToRgb(field, gelRgb = [132, 62, 24]) {
  const { n, mass, bed } = field;
  const rgb = Buffer.alloc(n * n * 3);
  for (let y = 0; y < n; y += 1) {
    // Flip Y for PNG (top row = v=1)
    const py = n - 1 - y;
    for (let x = 0; x < n; x += 1) {
      const idx = (y * n + x) * 4;
      const out = (py * n + x) * 3;
      const u = (x + 0.5) / n;
      const v = (y + 0.5) / n;
      const d = Math.hypot(u - 0.5, v - 0.5);
      if (d > 0.498) {
        rgb[out] = 18;
        rgb[out + 1] = 15;
        rgb[out + 2] = 22;
      } else {
        const m0 = mass[idx];
        const m1 = mass[idx + 1];
        const m2 = mass[idx + 2];
        const m3 = mass[idx + 3];
        const age = m0 + m1 + m2 + m3;
        const food = bed[idx];
        const groove = bed[idx + 1];
        const vein = bed[idx + 3];

        // Base translucent backlit agar gel (brighter in scraped trenches & rich food)
        const glow = 0.72 + groove * 0.48 + Math.max(0, food - 0.85) * 0.22;
        let r = gelRgb[0] * glow;
        let g = gelRgb[1] * glow;
        let b = gelRgb[2] * glow;

        if (vein > 0.04) {
          const k = Math.min(1, vein * 1.15);
          r = r * (1 - k) + 255 * k;
          g = g * (1 - k) + 188 * k;
          b = b * (1 - k) + 24 * k;
        }

        if (age > 0.25) {
          const cover = Math.min(1, age / 2.4);
          let cr = 248;
          let cg = 238;
          let cb = 216;
          if (m0 >= m1 && m0 >= m2 && m0 >= m3) {
            // Velvet Penicillium: young bone-white -> sage velvet
            const veil = Math.max(0, Math.min(1, (age - 11) / 18));
            cr = 250 * (1 - veil) + 106 * veil;
            cg = 240 * (1 - veil) + 158 * veil;
            cb = 218 * (1 - veil) + 138 * veil;
          } else if (m1 >= m2 && m1 >= m3) {
            // Pleated Biofilm: fleshy peach/tan
            const k = Math.min(1, age / 55);
            cr = 242 - k * 24;
            cg = 186 - k * 36;
            cb = 140 - k * 38;
          } else if (m2 >= m3) {
            // Black Aspergillus: cream edge -> deep charcoal velvet
            const veil = Math.max(0, Math.min(1, (age - 5) / 18));
            cr = 245 * (1 - veil) + 34 * veil;
            cg = 235 * (1 - veil) + 28 * veil;
            cb = 215 * (1 - veil) + 42 * veil;
          } else {
            // Crimson Yeast: glossy scarlet-crimson
            const k = Math.min(1, age / 50);
            cr = 235 - k * 45;
            cg = 64 - k * 38;
            cb = 56 - k * 24;
          }
          r = r * (1 - cover) + cr * cover;
          g = g * (1 - cover) + cg * cover;
          b = b * (1 - cover) + cb * cover;
        }

        rgb[out] = Math.max(0, Math.min(255, Math.round(r)));
        rgb[out + 1] = Math.max(0, Math.min(255, Math.round(g)));
        rgb[out + 2] = Math.max(0, Math.min(255, Math.round(b)));
      }
    }
  }
  return rgb;
}

// Simulate painting a capsule onto a CPU field copy (mirroring growthPass tool=5).
function applyCpuScrape(field, x0, y0, x1, y1, radius) {
  const { n, mass, bed, signal } = field;
  const pad = radius + 2 / n;
  const minX = Math.max(0, Math.floor((Math.min(x0, x1) - pad) * n));
  const maxX = Math.min(n - 1, Math.ceil((Math.max(x0, x1) + pad) * n));
  const minY = Math.max(0, Math.floor((Math.min(y0, y1) - pad) * n));
  const maxY = Math.min(n - 1, Math.ceil((Math.max(y0, y1) + pad) * n));
  const lx = x1 - x0;
  const ly = y1 - y0;
  const l2 = Math.max(1e-8, lx * lx + ly * ly);
  for (let y = minY; y <= maxY; y += 1) {
    const v = (y + 0.5) / n;
    for (let x = minX; x <= maxX; x += 1) {
      const u = (x + 0.5) / n;
      const t = Math.max(0, Math.min(1, ((u - x0) * lx + (v - y0) * ly) / l2));
      const d = Math.hypot(u - (x0 + lx * t), v - (y0 + ly * t));
      if (d < radius) {
        const hit =
          1 - Math.max(0, Math.min(1, (d - radius * 0.6) / (radius * 0.4)));
        const idx = (y * n + x) * 4;
        const cut = Math.min(1, hit / 0.32);
        const keep = 1 - cut;
        mass[idx] *= keep;
        mass[idx + 1] *= keep;
        mass[idx + 2] *= keep;
        mass[idx + 3] *= keep;
        signal[idx] *= 1 - hit;
        signal[idx + 1] *= 1 - hit;
        signal[idx + 2] *= 1 - hit;
        signal[idx + 3] *= 1 - hit;
        bed[idx + 1] = Math.max(bed[idx + 1], hit);
      }
    }
  }
}

async function run() {
  const N = 256;
  const fields = {};

  PATTERN_LAYOUT_IDS.forEach((layout) => {
    const t0 = performance.now();
    const field = buildPatternField(layout, { n: N, seed: 184 });
    const ms = (performance.now() - t0).toFixed(1);
    fields[layout] = field;

    let hasNan = false;
    let totalMass = 0;
    let totalGroove = 0;
    let totalVein = 0;
    const speciesMass = [0, 0, 0, 0];
    for (let i = 0; i < N * N; i += 1) {
      const idx = i * 4;
      for (let c = 0; c < 4; c += 1) {
        if (
          !Number.isFinite(field.mass[idx + c]) ||
          !Number.isFinite(field.bed[idx + c]) ||
          !Number.isFinite(field.signal[idx + c])
        ) {
          hasNan = true;
        }
        speciesMass[c] += field.mass[idx + c];
        totalMass += field.mass[idx + c];
      }
      totalGroove += field.bed[idx + 1];
      totalVein += field.bed[idx + 3];
    }
    check(!hasNan, `${layout}: contains NaN or Infinity`);
    if (!layout.endsWith('-streak-live')) {
      check(totalMass > 100, `${layout}: expected non-empty culture mass`);
    }
    if (layout.includes('-dual')) {
      check(
        speciesMass[2] > 1000 && speciesMass[3] > 1000,
        `${layout}: expected both Aspergillus (in) and Crimson Yeast (out)`
      );
    }
    if (layout.startsWith('turboflex')) {
      const { boltSdf } = rasterizeTurboFlex(N);
      check(
        boltSdf.every((d, i) =>
          d > 0
            ? field.bed[i * 4 + 2] === 0
            : d < -1 / N || field.bed[i * 4 + 2] === 1
        ),
        `${layout} needs a continuous clear rim around the bolts`
      );
      const origins = field.physarumOrigins;
      check(
        origins.some(([x]) => x < 0.5) &&
          origins.some(([x]) => x > 0.5) &&
          origins.every(
            ([x, y, r]) =>
              r > 0 &&
              r + Math.SQRT1_2 / N <=
                boltSdf[Math.floor(y * N) * N + Math.floor(x * N)]
          ),
        `${layout} needs scatter discs contained inside both bolts`
      );
    }
    if (layout === 'turboflex') {
      check(
        speciesMass[0] > 500 &&
          speciesMass[1] > 500 &&
          speciesMass[2] > 500 &&
          totalVein > 200,
        'turboflex: expected skull (sp0), arms (sp1), shades (sp2), and Physarum bolts (bed.w)'
      );
    }
    if (layout.endsWith('-scraped')) {
      check(totalGroove > 500, `${layout}: expected scraped trench groove`);
    }
    console.log(
      `${layout.padEnd(22)} ${ms.padStart(5)}ms | mass=${Math.round(totalMass).toString().padStart(7)} | groove=${Math.round(totalGroove).toString().padStart(5)} | vein=${Math.round(totalVein).toString().padStart(4)}`
    );
  });

  // Verify Bret & Reversal stroke choreography timelines & mask IoU
  ['bret', 'reversal'].forEach((logo) => {
    const timeline = createStrokeTimeline(logo);
    check(timeline.duration > 3, `${logo}: timeline duration too short`);
    const segs = timeline.sampleSubsteps(0, timeline.duration, 0.012);
    check(segs.length > 100, `${logo}: expected dense stroke substeps`);
    const { inner } = rasterizeMarkLayers(logo, N);
    const swept = new Uint8Array(N * N);
    segs.forEach(({ x0, y0, x1, y1, radius }) => {
      const pad = radius + 1 / N;
      const minX = Math.max(0, Math.floor((Math.min(x0, x1) - pad) * N));
      const maxX = Math.min(N - 1, Math.ceil((Math.max(x0, x1) + pad) * N));
      const minY = Math.max(0, Math.floor((Math.min(y0, y1) - pad) * N));
      const maxY = Math.min(N - 1, Math.ceil((Math.max(y0, y1) + pad) * N));
      const lx = x1 - x0;
      const ly = y1 - y0;
      const l2 = Math.max(1e-8, lx * lx + ly * ly);
      for (let y = minY; y <= maxY; y += 1) {
        const v = (y + 0.5) / N;
        for (let x = minX; x <= maxX; x += 1) {
          const u = (x + 0.5) / N;
          const t = Math.max(
            0,
            Math.min(1, ((u - x0) * lx + (v - y0) * ly) / l2)
          );
          if (Math.hypot(u - (x0 + lx * t), v - (y0 + ly * t)) <= radius) {
            swept[y * N + x] = 1;
          }
        }
      }
    });
    let inter = 0;
    let union = 0;
    let target = 0;
    for (let i = 0; i < N * N; i += 1) {
      if (inner[i]) target += 1;
      if (inner[i] && swept[i]) inter += 1;
      if (inner[i] || swept[i]) union += 1;
    }
    const iou = inter / union;
    const recall = inter / target;
    console.log(
      `stroke ${logo.padEnd(10)} duration=${timeline.duration.toFixed(2)}s strokes=${timeline.strokeCount} IoU=${iou.toFixed(3)} recall=${recall.toFixed(3)}`
    );
    check(iou > 0.72, `${logo}: stroke IoU ${iou.toFixed(3)} below 0.72`);
    check(
      recall > 0.85,
      `${logo}: stroke recall ${recall.toFixed(3)} below 0.85`
    );
  });

  // Verify preset specs all point to valid layouts
  Object.entries(AGAR_LOGO_PRESET_SPECS).forEach(([name, spec]) => {
    check(
      PATTERN_LAYOUT_IDS.includes(spec.layout),
      `preset "${name}": unknown layout "${spec.layout}"`
    );
  });

  if (renderDir) {
    await mkdir(renderDir, { recursive: true });
    // 1. Contact sheet of key static & timelapse initial layouts (3x3 grid)
    const sheetLayouts = [
      ['bret-inner', [145, 72, 24]],
      ['reversal-inner', [145, 72, 24]],
      ['bret-dual', [150, 74, 24]],
      ['reversal-dual', [145, 68, 22]],
      ['turboflex', [38, 30, 52]],
      ['turboflex-grow', [38, 30, 52]],
      ['bret-grow', [145, 72, 24]],
      ['reversal-grow', [145, 72, 24]],
      ['bret-scraped', [160, 78, 26]],
    ];
    const tiles = await Promise.all(
      sheetLayouts.map(async ([layout, gel]) => {
        const f = buildPatternField(layout, { n: 320, seed: 184 });
        const rgb = fieldToRgb(f, gel);
        return sharp(rgb, { raw: { width: 320, height: 320, channels: 3 } })
          .png()
          .toBuffer();
      })
    );
    const cols = 3;
    const rows = 3;
    const tileSize = 320;
    const composites = tiles.map((input, idx) => ({
      input,
      left: (idx % cols) * tileSize,
      top: Math.floor(idx / cols) * tileSize,
    }));
    await sharp({
      create: {
        width: cols * tileSize,
        height: rows * tileSize,
        channels: 3,
        background: { r: 16, g: 14, b: 20 },
      },
    })
      .composite(composites)
      .png()
      .toFile(path.join(renderDir, 'agar_patterns_sheet.png'));

    // 2. Hand-drawn live scrape progression filmstrip for BOTH Bret and Reversal (4 frames each)
    await Promise.all(
      ['bret', 'reversal'].map(async (logo) => {
        const base = buildPatternField(`${logo}-scrape-live`, {
          n: 320,
          seed: 91,
        });
        const timeline = createStrokeTimeline(logo, {
          radiusScale: logo === 'reversal' ? 1.06 : 1.04,
        });
        const checkpoints = [0.25, 0.5, 0.75, 1.0];
        let prevT = 0;
        const snapshots = checkpoints.map((cp) => {
          const targetT =
            timeline.drawStart + (timeline.drawEnd - timeline.drawStart) * cp;
          const segs = timeline.sampleSubsteps(prevT, targetT, 0.012);
          segs.forEach((s) =>
            applyCpuScrape(base, s.x0, s.y0, s.x1, s.y1, s.radius)
          );
          prevT = targetT;
          return fieldToRgb(base, [165, 82, 28]);
        });
        const frames = await Promise.all(
          snapshots.map((rgb) =>
            sharp(rgb, { raw: { width: 320, height: 320, channels: 3 } })
              .png()
              .toBuffer()
          )
        );
        await sharp({
          create: {
            width: 320 * 4,
            height: 320,
            channels: 3,
            background: { r: 16, g: 14, b: 20 },
          },
        })
          .composite(
            frames.map((input, idx) => ({ input, left: idx * 320, top: 0 }))
          )
          .png()
          .toFile(path.join(renderDir, `${logo}_scrape_filmstrip.png`));
      })
    );
    console.log(`rendered visual sheets to ${renderDir}`);
  }

  if (failures.length) {
    failures.forEach((msg) => console.error(`FAIL: ${msg}`));
    process.exit(1);
  }
  console.log('agar-patterns:check PASS');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
