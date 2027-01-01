#!/usr/bin/env node

/* eslint-disable import/no-extraneous-dependencies, no-console */
// Bakes Bret, Reversal (vector polygons from their GLBs + distance-field-snapped
// hand-drawn stroke splines) and TurboFlex (semantic class bitmap from
// public/images/turbo_flex.png) into compact, three-free data modules under
// src/modules/agarPatterns/. Re-run whenever a source logo asset changes:
//   node scripts/agar-bake-patterns.mjs
import { NodeIO } from '@gltf-transform/core';
import { KHRDracoMeshCompression } from '@gltf-transform/extensions';

import draco3d from 'draco3dgltf';
import Module from 'manifold-3d';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import sharp from 'sharp';

import { REPO_ROOT } from './lib/loadModules.mjs';

const OUT_DIR = path.join(REPO_ROOT, 'src/modules/agarPatterns');

const GLB_MARKS = [
  { file: 'Bret.glb', id: 'bret', layers: { in: 'bret-in', out: 'bret-out' } },
  {
    file: 'Reversal.glb',
    id: 'reversal',
    layers: { in: 'reversal-in', out: 'reversal-out' },
  },
];

// Measured directly from the scanned Bret.glb top caps (B2: 41.9°, R2: 44.1°, T2: 45.2°):
// broad-edge chisel marker held at ~43.5° with ~0.057 full width and ~0.017 thickness.
const BRET_CHISEL = {
  angleDeg: 43.5,
  halfWidth: 0.028,
  halfThickness: 0.0082,
};

// Hand-authored calligraphic strokes in natural drawing order (mark space
// [-0.5, 0.5], +Y up). Bret uses clean broad-edge chisel strokes fitted
// directly to the scanned GLB (no noisy hill-climbing); Reversal uses a round
// nib snapped gently to the distance-transform ridge with preserved spiral tips.
const RAW_STROKES = {
  reversal: [
    {
      name: 'Continuous Knot',
      baseRadius: 0.0185,
      preserveEnds: 6,
      points: [
        // Tight clockwise starting circle in top bulb -> spiral out into top crest
        [-0.018, 0.187],
        [-0.026, 0.193],
        [-0.016, 0.2],
        [-0.006, 0.191],
        [-0.016, 0.18],
        [-0.04, 0.186],
        [-0.072, 0.21],
        [-0.082, 0.246],
        [-0.04, 0.274],
        [0.028, 0.274],
        [0.084, 0.244],
        [0.092, 0.196],
        [0.046, 0.145],
        [-0.042, 0.1],
        [-0.142, 0.068],
        [-0.202, 0.082],
        [-0.23, 0.125],
        [-0.212, 0.172],
        [-0.156, 0.186],
        [-0.082, 0.158],
        [0.018, 0.104],
        [0.124, 0.062],
        [0.212, 0.065],
        [0.26, 0.106],
        [0.25, 0.16],
        [0.198, 0.184],
        [0.132, 0.156],
        [0.044, 0.09],
        [-0.066, 0.028],
        [-0.182, -0.028],
        [-0.296, -0.064],
        [-0.368, -0.052],
        [-0.39, 0.0],
        [-0.356, 0.046],
        [-0.286, 0.048],
        [-0.165, 0.026],
        [-0.008, -0.002],
        [0.158, -0.032],
        [0.298, -0.054],
        [0.376, -0.04],
        [0.4, 0.0],
        [0.366, 0.05],
        [0.3, 0.054],
        [0.202, 0.016],
        [0.084, -0.042],
        [-0.046, -0.112],
        [-0.138, -0.178],
        [-0.198, -0.19],
        [-0.25, -0.158],
        [-0.246, -0.098],
        [-0.194, -0.064],
        [-0.104, -0.074],
        [0.016, -0.125],
        [0.122, -0.178],
        [0.192, -0.192],
        [0.242, -0.155],
        [0.236, -0.098],
        [0.178, -0.074],
        [0.084, -0.106],
        [-0.018, -0.156],
        [-0.078, -0.21],
        [-0.078, -0.26],
        [-0.014, -0.286],
        [0.058, -0.272],
        [0.088, -0.226],
        // Tight counter-clockwise closing circle in bottom bulb
        [0.066, -0.188],
        [0.038, -0.182],
        [0.016, -0.187],
        [0.009, -0.198],
        [0.022, -0.205],
        [0.032, -0.195],
        [0.021, -0.189],
      ],
    },
  ],
  bret: [
    // --- B (4 strokes) ---
    {
      letter: 'B',
      name: 'B1 · inner tuck',
      baseRadius: 0.0082,
      nib: BRET_CHISEL,
      noSnap: true,
      points: [
        [-0.136, 0.294],
        [-0.112, 0.266],
        [-0.086, 0.236],
      ],
    },
    {
      letter: 'B',
      name: 'B2 · top sweep',
      baseRadius: 0.0082,
      nib: BRET_CHISEL,
      noSnap: true,
      points: [
        [-0.231, 0.459],
        [-0.158, 0.386],
        [-0.088, 0.338],
        [-0.026, 0.326],
        [0.012, 0.342],
      ],
    },
    {
      letter: 'B',
      name: 'B3 · back-pull',
      baseRadius: 0.0082,
      nib: BRET_CHISEL,
      noSnap: true,
      points: [
        [0.012, 0.342],
        [-0.042, 0.286],
        [-0.098, 0.228],
      ],
    },
    {
      letter: 'B',
      name: 'B4 · B bowl',
      baseRadius: 0.0082,
      nib: BRET_CHISEL,
      noSnap: true,
      points: [
        [-0.098, 0.228],
        [-0.036, 0.268],
        [0.054, 0.272],
        [0.146, 0.224],
        [0.192, 0.136],
        [0.162, 0.048],
        [0.086, 0.002],
        [-0.006, 0.002],
        [-0.072, 0.016],
      ],
    },

    // --- R (4 strokes) ---
    {
      letter: 'R',
      name: 'R1 · inner tuck',
      baseRadius: 0.0082,
      nib: BRET_CHISEL,
      noSnap: true,
      points: [
        [-0.136, 0.136],
        [-0.114, 0.11],
        [-0.09, 0.084],
      ],
    },
    {
      letter: 'R',
      name: 'R2 · top sweep',
      baseRadius: 0.0082,
      nib: BRET_CHISEL,
      noSnap: true,
      points: [
        [-0.212, 0.251],
        [-0.154, 0.19],
        [-0.092, 0.148],
        [-0.026, 0.144],
        [0.034, 0.172],
      ],
    },
    {
      letter: 'R',
      name: 'R3 · back-pull',
      baseRadius: 0.0082,
      nib: BRET_CHISEL,
      noSnap: true,
      points: [
        [0.034, 0.172],
        [-0.022, 0.114],
        [-0.076, 0.056],
      ],
    },
    {
      letter: 'R',
      name: 'R4 · R arch & leg',
      baseRadius: 0.0082,
      nib: BRET_CHISEL,
      noSnap: true,
      points: [
        [-0.076, 0.056],
        [-0.016, 0.092],
        [0.068, 0.086],
        [0.126, 0.034],
        [0.138, -0.056],
        [0.146, -0.184],
      ],
    },

    // --- E (6 strokes — tallest letter) ---
    {
      letter: 'E',
      name: 'E1 · inner tuck',
      baseRadius: 0.0082,
      nib: BRET_CHISEL,
      noSnap: true,
      points: [
        [-0.144, 0.004],
        [-0.108, -0.028],
        [-0.072, -0.06],
      ],
    },
    {
      letter: 'E',
      name: 'E2 · top sweep',
      baseRadius: 0.0082,
      nib: BRET_CHISEL,
      noSnap: true,
      points: [
        [-0.212, 0.11],
        [-0.146, 0.054],
        [-0.082, 0.014],
        [-0.022, 0.004],
        [0.018, 0.012],
      ],
    },
    {
      letter: 'E',
      name: 'E3 · upper back-pull',
      baseRadius: 0.0082,
      nib: BRET_CHISEL,
      noSnap: true,
      points: [
        [0.018, 0.012],
        [-0.026, -0.026],
        [-0.068, -0.062],
      ],
    },
    {
      letter: 'E',
      name: 'E4 · mid flick',
      baseRadius: 0.0082,
      nib: { ...BRET_CHISEL, halfWidth: 0.022 },
      noSnap: true,
      points: [
        [-0.058, -0.048],
        [-0.035, -0.056],
        [-0.012, -0.064],
      ],
    },
    {
      letter: 'E',
      name: 'E5 · mid back-pull',
      baseRadius: 0.0082,
      nib: BRET_CHISEL,
      noSnap: true,
      points: [
        [0.034, -0.046],
        [-0.005, -0.076],
        [-0.044, -0.104],
      ],
    },
    {
      letter: 'E',
      name: 'E6 · tall spine & tail',
      baseRadius: 0.0082,
      nib: BRET_CHISEL,
      noSnap: true,
      points: [
        [-0.044, -0.104],
        [-0.046, -0.168],
        [-0.03, -0.236],
        [-0.002, -0.304],
        [0.048, -0.368],
        [0.118, -0.424],
        [0.184, -0.442],
        [0.242, -0.402],
      ],
    },

    // --- T (5 strokes) ---
    {
      letter: 'T',
      name: 'T1 · inner tuck',
      baseRadius: 0.0082,
      nib: BRET_CHISEL,
      noSnap: true,
      points: [
        [-0.124, -0.194],
        [-0.1, -0.214],
        [-0.076, -0.234],
      ],
    },
    {
      letter: 'T',
      name: 'T2 · top sweep',
      baseRadius: 0.0082,
      nib: BRET_CHISEL,
      noSnap: true,
      points: [
        [-0.186, -0.068],
        [-0.138, -0.136],
        [-0.088, -0.188],
        [-0.03, -0.22],
        [0.018, -0.222],
        [0.052, -0.208],
      ],
    },
    {
      letter: 'T',
      name: 'T3 · back-pull',
      baseRadius: 0.0082,
      nib: BRET_CHISEL,
      noSnap: true,
      points: [
        [0.052, -0.208],
        [0.012, -0.234],
        [-0.028, -0.264],
      ],
    },
    {
      letter: 'T',
      name: 'T4 · T stem',
      baseRadius: 0.0082,
      nib: BRET_CHISEL,
      noSnap: true,
      points: [
        [-0.028, -0.262],
        [-0.028, -0.36],
        [-0.026, -0.454],
      ],
    },
    {
      letter: 'T',
      name: 'T5 · T crossbar',
      baseRadius: 0.0082,
      nib: { angleDeg: 28, halfWidth: 0.019, halfThickness: 0.0075 },
      noSnap: true,
      points: [
        [-0.132, -0.304],
        [-0.028, -0.294],
        [0.078, -0.291],
        [0.168, -0.292],
      ],
    },
  ],
};

const round4 = (v) => Math.round(v * 1e4) / 1e4;

async function bakeGlbMarks() {
  const wasm = await Module();
  wasm.setup();
  const io = new NodeIO()
    .registerExtensions([KHRDracoMeshCompression])
    .registerDependencies({
      'draco3d.decoder': await draco3d.createDecoderModule(),
    });

  const result = {};
  // eslint-disable-next-line no-restricted-syntax
  for (const mark of GLB_MARKS) {
    // eslint-disable-next-line no-await-in-loop
    const doc = await io.read(path.join(REPO_ROOT, 'public/models', mark.file));
    const nodes = doc.getRoot().listNodes();
    const layers = Object.entries(mark.layers).map(([layer, nodeName]) => {
      const node = nodes.find((entry) => entry.getName() === nodeName);
      const [sx, sy, sz] = node.getScale();
      const prim = node.getMesh().listPrimitives()[0];
      const source = prim.getAttribute('POSITION').getArray();
      const verts = new Float32Array(source.length);
      for (let i = 0; i < source.length; i += 3) {
        verts[i] = source[i] * sx;
        verts[i + 1] = -source[i + 2] * sz;
        verts[i + 2] = source[i + 1] * sy;
      }
      const index = prim.getIndices().getArray();
      const faces = [];
      for (let t = 0; t < index.length; t += 3) {
        const [a, b, c] = [index[t] * 3, index[t + 1] * 3, index[t + 2] * 3];
        const area =
          (verts[b] - verts[a]) * (verts[c + 1] - verts[a + 1]) -
          (verts[c] - verts[a]) * (verts[b + 1] - verts[a + 1]);
        if (Math.abs(area) > 1e-12) {
          const [p, q] = area > 0 ? [b, c] : [c, b];
          faces.push([
            [verts[a], verts[a + 1]],
            [verts[p], verts[p + 1]],
            [verts[q], verts[q + 1]],
          ]);
        }
      }
      // Simplify slightly for compact bundle size (0.0012 in unit space < 0.7 px at 512).
      const outline = new wasm.CrossSection(faces, 'Positive').simplify(0.0012);
      return {
        layer,
        polygons: outline
          .toPolygons()
          .map((ring) => ring.map(([x, y]) => [x, y])),
      };
    });

    const points = layers.flatMap(({ polygons }) => polygons.flat());
    const xs = points.map(([x]) => x);
    const ys = points.map(([, y]) => y);
    const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
    const cy = (Math.min(...ys) + Math.max(...ys)) / 2;
    const span = Math.max(
      Math.max(...xs) - Math.min(...xs),
      Math.max(...ys) - Math.min(...ys)
    );
    result[mark.id] = Object.fromEntries(
      layers.map(({ layer, polygons }) => [
        layer,
        polygons.map((ring) =>
          ring.map(([x, y]) => [
            round4((x - cx) / span),
            round4((y - cy) / span),
          ])
        ),
      ])
    );
    const summary = Object.entries(result[mark.id])
      .map(([k, p]) => `${k} ${p.length} rings / ${p.flat().length} pts`)
      .join(', ');
    console.log(`baked ${mark.id}: ${summary}`);
  }
  return result;
}

// Compute exact Euclidean distance transform inside a binary mask (512x512)
// so we can gently snap each authored stroke point to the exact centerline ridge
// and measure local stroke half-widths.
async function computeInnerDistanceField(polygons, N = 512) {
  const toX = (x) => ((x + 0.55) / 1.1) * N;
  const toY = (y) => ((0.55 - y) / 1.1) * N;
  const d = polygons
    .map(
      (ring) =>
        `M ${ring.map(([x, y]) => `${toX(x).toFixed(2)},${toY(y).toFixed(2)}`).join(' L ')} Z`
    )
    .join(' ');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${N}" height="${N}"><rect width="100%" height="100%" fill="#000"/><path d="${d}" fill="#fff" fill-rule="evenodd"/></svg>`;
  const { data } = await sharp(Buffer.from(svg))
    .greyscale()
    .raw()
    .toBuffer({ resolveWithObject: true });

  // Felzenszwalb-Huttenlocher exact squared EDT on outside pixels
  const INF = 1e12;
  const grid = new Float64Array(N * N);
  for (let i = 0; i < N * N; i += 1) grid[i] = data[i] > 127 ? INF : 0;

  const edt1d = (f, n) => {
    const v = new Int32Array(n);
    const z = new Float64Array(n + 1);
    const out = new Float64Array(n);
    let k = 0;
    v[0] = 0;
    z[0] = -INF;
    z[1] = INF;
    for (let q = 1; q < n; q += 1) {
      let s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
      while (s <= z[k]) {
        k -= 1;
        s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
      }
      k += 1;
      v[k] = q;
      z[k] = s;
      z[k + 1] = INF;
    }
    k = 0;
    for (let q = 0; q < n; q += 1) {
      while (z[k + 1] < q) k += 1;
      const dx = q - v[k];
      out[q] = dx * dx + f[v[k]];
    }
    return out;
  };

  const col = new Float64Array(N);
  const tmp = new Float64Array(N * N);
  for (let x = 0; x < N; x += 1) {
    for (let y = 0; y < N; y += 1) col[y] = grid[y * N + x];
    const d1 = edt1d(col, N);
    for (let y = 0; y < N; y += 1) tmp[y * N + x] = d1[y];
  }
  const dist = new Float32Array(N * N);
  const row = new Float64Array(N);
  for (let y = 0; y < N; y += 1) {
    for (let x = 0; x < N; x += 1) row[x] = tmp[y * N + x];
    const d2 = edt1d(row, N);
    for (let x = 0; x < N; x += 1)
      dist[y * N + x] = (Math.sqrt(d2[x]) / N) * 1.1;
  }
  return { dist, N };
}

function refineStrokes(strokes, { dist, N }) {
  const toPx = (x) => ((x + 0.55) / 1.1) * N;
  const toPy = (y) => ((0.55 - y) / 1.1) * N;
  const fromPx = (px) => (px / N) * 1.1 - 0.55;
  const fromPy = (py) => 0.55 - (py / N) * 1.1;
  const sample = (px, py) => {
    const x = Math.max(0, Math.min(N - 1, Math.round(px)));
    const y = Math.max(0, Math.min(N - 1, Math.round(py)));
    return dist[y * N + x];
  };

  return strokes.map((stroke) => {
    if (stroke.noSnap) {
      return {
        ...(stroke.letter ? { letter: stroke.letter } : {}),
        ...(stroke.nib ? { nib: stroke.nib } : {}),
        name: stroke.name,
        baseRadius: stroke.baseRadius,
        points: stroke.points.map(([x, y]) => [
          round4(x),
          round4(y),
          round4(stroke.baseRadius),
        ]),
      };
    }
    const keepEnds = stroke.preserveEnds ?? 0;
    const pts = stroke.points.map(([x, y], idx) => {
      // Gently hill-climb perpendicular/locally within 5px to center on the exact ridge
      // without collapsing endpoints or authored tight-spiral curls inward.
      const inPreservedTip =
        keepEnds > 0 &&
        (idx < keepEnds || idx >= stroke.points.length - keepEnds);
      const isEnd = idx === 0 || idx === stroke.points.length - 1;
      const cx = toPx(x);
      const cy = toPy(y);
      let bestX = cx;
      let bestY = cy;
      let bestD = sample(cx, cy);
      let searchR = 5;
      if (inPreservedTip) searchR = 0;
      else if (isEnd) searchR = 2;
      for (let dy = -searchR; dy <= searchR; dy += 1) {
        for (let dx = -searchR; dx <= searchR; dx += 1) {
          if (dx * dx + dy * dy <= searchR * searchR) {
            const d = sample(cx + dx, cy + dy);
            if (d > bestD + 0.0004) {
              bestD = d;
              bestX = cx + dx;
              bestY = cy + dy;
            }
          }
        }
      }
      const snappedX = round4(fromPx(bestX));
      const snappedY = round4(fromPy(bestY));
      const clampedR = round4(
        Math.max(
          stroke.baseRadius * 0.72,
          Math.min(stroke.baseRadius * 1.28, bestD || stroke.baseRadius)
        )
      );
      return [snappedX, snappedY, clampedR];
    });
    return {
      ...(stroke.letter ? { letter: stroke.letter } : {}),
      name: stroke.name,
      baseRadius: stroke.baseRadius,
      points: pts,
    };
  });
}

// Bake TurboFlex into a semantic multi-culture class bitmap:
//   '.' = empty agar
//   'w' = white skull bone (young Velvet Penicillium)
//   'g' = grey skull/lens shading (mid-age Velvet Penicillium)
//   'k' = black sunglasses/outlines/nose (Black Aspergillus)
//   'p' = peach arm highlight/base (Pleated Biofilm)
//   's' = terracotta arm shadow (deep Pleated Biofilm / Crimson Yeast accent)
//   'y' = golden lightning bolts (Golden Physarum)
async function bakeTurboFlex(targetWidth = 200) {
  const classes = {
    k: [22, 16, 12],
    w: [255, 255, 255],
    g: [168, 168, 168],
    p: [240, 168, 138],
    s: [206, 122, 102],
    y: [246, 194, 18],
  };
  const nearest = (r, g, b) => {
    let best = 'k';
    let bestDist = Infinity;
    Object.entries(classes).forEach(([key, [cr, cg, cb]]) => {
      const d = (r - cr) ** 2 + (g - cg) ** 2 + (b - cb) ** 2;
      if (d < bestDist) {
        bestDist = d;
        best = key;
      }
    });
    return best;
  };

  const { data, info } = await sharp(
    path.join(REPO_ROOT, 'public/images/turbo_flex.png')
  )
    .flatten({ background: '#ffffff' })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const { width, height } = info;
  const grid = new Array(width * height);
  for (let i = 0; i < width * height; i += 1) {
    grid[i] = nearest(data[i * 3], data[i * 3 + 1], data[i * 3 + 2]);
  }

  // Flood-fill outer white background to '.'
  const stack = [];
  const push = (x, y) => {
    if (x < 0 || y < 0 || x >= width || y >= height) return;
    const idx = y * width + x;
    if (grid[idx] !== 'w') return;
    grid[idx] = '.';
    stack.push(idx);
  };
  for (let x = 0; x < width; x += 1) {
    push(x, 0);
    push(x, height - 1);
  }
  for (let y = 0; y < height; y += 1) {
    push(0, y);
    push(width - 1, y);
  }
  while (stack.length) {
    const idx = stack.pop();
    const x = idx % width;
    const y = (idx - x) / width;
    push(x + 1, y);
    push(x - 1, y);
    push(x, y + 1);
    push(x, y - 1);
  }

  let x0 = width;
  let y0 = height;
  let x1 = -1;
  let y1 = -1;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (grid[y * width + x] !== '.') {
        if (x < x0) x0 = x;
        if (y < y0) y0 = y;
        if (x > x1) x1 = x;
        if (y > y1) y1 = y;
      }
    }
  }
  const boxW = x1 - x0 + 1;
  const boxH = y1 - y0 + 1;
  const scale = boxW / targetWidth;
  const targetHeight = Math.max(1, Math.round(boxH / scale));
  const rows = [];
  for (let ty = 0; ty < targetHeight; ty += 1) {
    let row = '';
    for (let tx = 0; tx < targetWidth; tx += 1) {
      const counts = {};
      const sx0 = Math.floor(x0 + tx * scale);
      const sx1 = Math.max(sx0 + 1, Math.floor(x0 + (tx + 1) * scale));
      const sy0 = Math.floor(y0 + ty * scale);
      const sy1 = Math.max(sy0 + 1, Math.floor(y0 + (ty + 1) * scale));
      for (let y = sy0; y < sy1; y += 1) {
        for (let x = sx0; x < sx1; x += 1) {
          const key = grid[y * width + x];
          counts[key] = (counts[key] ?? 0) + (key === 'k' ? 1.18 : 1);
        }
      }
      row += Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0];
    }
    rows.push(
      row.replace(/(.)\1*/gu, (run, ch) =>
        run.length === 1 ? ch : `${run.length}${ch}`
      )
    );
  }
  console.log(`baked turboflex: ${targetWidth}x${targetHeight}`);
  return { w: targetWidth, h: targetHeight, rows };
}

async function main() {
  await mkdir(OUT_DIR, { recursive: true });
  const [marks, turboflex] = await Promise.all([
    bakeGlbMarks(),
    bakeTurboFlex(196),
  ]);

  const refinedStrokes = {};
  // eslint-disable-next-line no-restricted-syntax
  for (const id of ['bret', 'reversal']) {
    // eslint-disable-next-line no-await-in-loop
    const edt = await computeInnerDistanceField(marks[id].in, 512);
    refinedStrokes[id] = refineStrokes(RAW_STROKES[id], edt);
    console.log(
      `refined ${id} strokes: ${refinedStrokes[id].length} strokes / ${refinedStrokes[id].reduce((n, s) => n + s.points.length, 0)} pts`
    );
  }

  const marksSrc =
    '// Generated by scripts/agar-bake-patterns.mjs — do not edit by hand.\n' +
    '// Unit-normalized ([-0.5, 0.5], +Y up) polygons for Bret & Reversal\n' +
    '// plus RLE semantic class bitmap for TurboFlex.\n' +
    '/* eslint-disable */\n' +
    `export const MARK_POLYGONS = ${JSON.stringify(marks)};\n\n` +
    `export const TURBOFLEX_BITMAP = ${JSON.stringify(turboflex)};\n`;

  const strokesSrc =
    '// Generated by scripts/agar-bake-patterns.mjs — do not edit by hand.\n' +
    '// Hand-drawn calligraphic stroke order for Bret & Reversal.\n' +
    '// Each point is [x, y, localRadius] in unit mark space ([-0.5, 0.5], +Y up).\n' +
    '/* eslint-disable */\n' +
    `export const LOGO_STROKES = ${JSON.stringify(refinedStrokes, null, 2)};\n`;

  await Promise.all([
    writeFile(path.join(OUT_DIR, 'bakedMarks.js'), marksSrc),
    writeFile(path.join(OUT_DIR, 'bakedStrokes.js'), strokesSrc),
  ]);
  console.log(
    `wrote ${path.relative(REPO_ROOT, OUT_DIR)}/{bakedMarks,bakedStrokes}.js`
  );
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    process.stderr.write(`${error.stack ?? error}\n`);
    process.exit(1);
  });
