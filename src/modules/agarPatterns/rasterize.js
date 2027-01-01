import { SQUARES_H } from '@utils/argylePattern';

import { MARK_POLYGONS, TURBOFLEX_BITMAP } from './bakedMarks';

// Fast deterministic hash + smooth value noise in [0, 1] for organic edges.
/* eslint-disable no-bitwise */
function hash2(ix, iy, seed) {
  let h =
    Math.imul(ix, 374761393) ^
    Math.imul(iy, 668265263) ^
    Math.imul(seed | 0, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
/* eslint-enable no-bitwise */

export function valueNoise2d(x, y, seed = 1) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy, seed);
  const b = hash2(ix + 1, iy, seed);
  const c = hash2(ix, iy + 1, seed);
  const d = hash2(ix + 1, iy + 1, seed);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

export function fbm2d(u, v, seed = 1) {
  return (
    valueNoise2d(u * 14, v * 14, seed) * 0.55 +
    valueNoise2d(u * 34, v * 34, seed + 17) * 0.3 +
    valueNoise2d(u * 78, v * 78, seed + 53) * 0.15
  );
}

// Mark-space ([-0.5, 0.5], +Y up) -> Dish UV ([0, 1], +v up).
// Agar maps PlaneGeometry UV with u left->right and v bottom->top, matching +Y up.
export const MARK_FIT = {
  argyle: { scale: 0.84, ox: 0.5, oy: 0.5 },
  bret: { scale: 0.78, ox: 0.5, oy: 0.5 },
  reversal: { scale: 0.84, ox: 0.5, oy: 0.5 },
  turboflex: { scale: 0.84, ox: 0.5, oy: 0.515 },
};

export function markToUv(x, y, fit) {
  return [fit.ox + x * fit.scale, fit.oy + y * fit.scale];
}

// Scanline even-odd polygon fill onto an n x n binary mask (row y = 0 is v = 0).
export function rasterizePolygons(polygons, n, fit) {
  const mask = new Uint8Array(n * n);
  const edges = [];
  polygons.forEach((ring) => {
    const len = ring.length;
    for (let i = 0; i < len; i += 1) {
      const a = ring[i];
      const b = ring[(i + 1) % len];
      const x0 = (fit.ox + a[0] * fit.scale) * n;
      const y0 = (fit.oy + a[1] * fit.scale) * n;
      const x1 = (fit.ox + b[0] * fit.scale) * n;
      const y1 = (fit.oy + b[1] * fit.scale) * n;
      if (Math.abs(y1 - y0) >= 1e-7) {
        if (y0 < y1) {
          edges.push({
            yMin: y0,
            yMax: y1,
            xAtMin: x0,
            dxdy: (x1 - x0) / (y1 - y0),
          });
        } else {
          edges.push({
            yMin: y1,
            yMax: y0,
            xAtMin: x1,
            dxdy: (x0 - x1) / (y0 - y1),
          });
        }
      }
    }
  });

  const xs = [];
  for (let y = 0; y < n; y += 1) {
    const sy = y + 0.5;
    xs.length = 0;
    for (let i = 0; i < edges.length; i += 1) {
      const e = edges[i];
      if (sy >= e.yMin && sy < e.yMax) {
        xs.push(e.xAtMin + (sy - e.yMin) * e.dxdy);
      }
    }
    if (xs.length >= 2) {
      xs.sort((a, b) => a - b);
      const row = y * n;
      for (let i = 0; i + 1 < xs.length; i += 2) {
        const xStart = Math.max(0, Math.ceil(xs[i] - 0.5));
        const xEnd = Math.min(n - 1, Math.floor(xs[i + 1] - 0.5));
        for (let x = xStart; x <= xEnd; x += 1) mask[row + x] = 1;
      }
    }
  }
  return mask;
}

// Felzenszwalb-Huttenlocher linear-time 1D squared Euclidean distance transform.
function edt1d(f, n, vBuf, zBuf, outBuf) {
  const v = vBuf;
  const z = zBuf;
  const out = outBuf;
  const INF = 1e12;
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
}

function unsignedEdt(mask, n, targetValue) {
  const INF = 1e12;
  const tmp = new Float64Array(n * n);
  const col = new Float64Array(n);
  const out = new Float64Array(n);
  const v = new Int32Array(n);
  const z = new Float64Array(n + 1);

  for (let x = 0; x < n; x += 1) {
    for (let y = 0; y < n; y += 1) {
      col[y] = mask[y * n + x] === targetValue ? 0 : INF;
    }
    edt1d(col, n, v, z, out);
    for (let y = 0; y < n; y += 1) tmp[y * n + x] = out[y];
  }
  const dist = new Float32Array(n * n);
  const row = new Float64Array(n);
  for (let y = 0; y < n; y += 1) {
    const base = y * n;
    for (let x = 0; x < n; x += 1) row[x] = tmp[base + x];
    edt1d(row, n, v, z, out);
    for (let x = 0; x < n; x += 1) dist[base + x] = Math.sqrt(out[x]) / n;
  }
  return dist;
}

// Signed distance field in UV units: > 0 inside mask, < 0 outside mask.
export function signedDistanceField(mask, n) {
  const distToOut = unsignedEdt(mask, n, 0);
  const distToIn = unsignedEdt(mask, n, 1);
  const sdf = new Float32Array(n * n);
  for (let i = 0; i < n * n; i += 1) {
    sdf[i] = mask[i] ? distToOut[i] : -distToIn[i];
  }
  return sdf;
}

const ARGYLE_SPAN = 4 * Math.SQRT2;

function argyleDiamondRing({ sx, sy }) {
  return [
    [-0.5, -0.5],
    [0.5, -0.5],
    [0.5, 0.5],
    [-0.5, 0.5],
  ].map(([dx, dy]) => {
    const gx = sx + dx;
    const gy = sy + dy;
    // Rotate +45° in canvas space (Y down) and flip Y to match +v up in dish UV,
    // keeping SQUARES_H horizontal (wings left/right).
    return [
      (gx - gy) / Math.SQRT2 / ARGYLE_SPAN,
      -(gx + gy) / Math.SQRT2 / ARGYLE_SPAN,
    ];
  });
}

export function getArgylePolygons() {
  const base = [];
  const top = [];
  SQUARES_H.forEach((sq) => {
    const ring = argyleDiamondRing(sq);
    if (sq.layer === 't') top.push(ring);
    else base.push(ring);
  });
  return { base, top };
}

export function rasterizeArgyle(n, fit = MARK_FIT.argyle) {
  const { base, top } = getArgylePolygons();
  const baseMask = rasterizePolygons(base, n, fit);
  const topMask = rasterizePolygons(top, n, fit);
  const unionMask = new Uint8Array(n * n);
  for (let i = 0; i < n * n; i += 1) {
    unionMask[i] = baseMask[i] || topMask[i] ? 1 : 0;
  }
  return {
    baseMask,
    topMask,
    unionMask,
    baseSdf: signedDistanceField(baseMask, n),
    topSdf: signedDistanceField(topMask, n),
    unionSdf: signedDistanceField(unionMask, n),
  };
}

export function rasterizeMarkLayers(logoId, n, fit = MARK_FIT[logoId]) {
  const mark = MARK_POLYGONS[logoId];
  if (!mark) throw new Error(`Unknown mark id: ${logoId}`);
  const inner = rasterizePolygons(mark.in, n, fit);
  const outer = rasterizePolygons(mark.out, n, fit);
  return {
    inner,
    outer,
    innerSdf: signedDistanceField(inner, n),
    outerSdf: signedDistanceField(outer, n),
  };
}

// Semantic class IDs for TurboFlex bitmap decoding:
// 0 = empty, 1 = w (skull white), 2 = g (skull/lens grey),
// 3 = k (black shades/outline), 4 = p (peach arm), 5 = s (arm shadow), 6 = y (lightning)
export const TURBO_CLASS = {
  '.': 0,
  w: 1,
  g: 2,
  k: 3,
  p: 4,
  s: 5,
  y: 6,
};

function expandRleRows(bitmap) {
  const { w, h, rows } = bitmap;
  const grid = new Uint8Array(w * h);
  for (let y = 0; y < h; y += 1) {
    const row = rows[y];
    let x = 0;
    let i = 0;
    while (i < row.length) {
      let count = 0;
      while (
        i < row.length &&
        row.charCodeAt(i) >= 48 &&
        row.charCodeAt(i) <= 57
      ) {
        count = count * 10 + (row.charCodeAt(i) - 48);
        i += 1;
      }
      const ch = row[i];
      i += 1;
      const cls = TURBO_CLASS[ch] ?? 0;
      const run = count || 1;
      const end = Math.min(w, x + run);
      for (; x < end; x += 1) grid[y * w + x] = cls;
    }
  }
  return grid;
}

export function rasterizeTurboFlex(n, fit = MARK_FIT.turboflex) {
  const { w, h } = TURBOFLEX_BITMAP;
  const src = expandRleRows(TURBOFLEX_BITMAP);
  const classes = new Uint8Array(n * n);
  const solidMask = new Uint8Array(n * n);
  const boltMask = new Uint8Array(n * n);
  const aspect = h / w;
  const spanX = fit.scale;
  const spanY = fit.scale * aspect;

  let leftSumX = 0;
  let leftSumY = 0;
  let leftCount = 0;
  let rightSumX = 0;
  let rightSumY = 0;
  let rightCount = 0;

  for (let y = 0; y < n; y += 1) {
    const v = (y + 0.5) / n;
    // Bitmap row 0 is top (+Y), while dish UV v = 1 is top.
    const ty = (0.5 - (v - fit.oy) / spanY) * h;
    if (ty >= 0 && ty < h) {
      const sy = Math.floor(ty);
      const rowOut = y * n;
      const rowSrc = sy * w;
      for (let x = 0; x < n; x += 1) {
        const u = (x + 0.5) / n;
        const tx = ((u - fit.ox) / spanX + 0.5) * w;
        if (tx >= 0 && tx < w) {
          const cls = src[rowSrc + Math.floor(tx)];
          if (cls) {
            classes[rowOut + x] = cls;
            if (cls === 6) {
              boltMask[rowOut + x] = 1;
              if (u < fit.ox) {
                leftSumX += u;
                leftSumY += v;
                leftCount += 1;
              } else {
                rightSumX += u;
                rightSumY += v;
                rightCount += 1;
              }
            } else {
              solidMask[rowOut + x] = 1;
            }
          }
        }
      }
    }
  }

  const boltCenters = [];
  if (leftCount > 0)
    boltCenters.push([leftSumX / leftCount, leftSumY / leftCount]);
  if (rightCount > 0)
    boltCenters.push([rightSumX / rightCount, rightSumY / rightCount]);

  return {
    classes,
    solidMask,
    boltMask,
    solidSdf: signedDistanceField(solidMask, n),
    boltSdf: signedDistanceField(boltMask, n),
    boltCenters,
  };
}
