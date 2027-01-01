/* eslint-disable no-continue, no-param-reassign */
// Three-free 2D multi-tier painted SDF & marching-squares contour extractor.
// Evaluates brush strokes into a smooth-blended silhouette (`sdf`), vertical
// height/tier field (`tier`), and per-brush dominance weights.
import { SCULPT_HALF_X, SCULPT_HALF_Z, roundedRectSdf } from './trayGeometry';

export const BRUSH_IDS = ['spine', 'marrow', 'dentition', 'phalanges'];
export const BRUSH_INDEX = {
  spine: 0,
  marrow: 1,
  dentition: 2,
  phalanges: 3,
};

export const GRID_X = 84;
export const GRID_Z = 54;
export const CELL_X = (SCULPT_HALF_X * 2) / (GRID_X - 1);
export const CELL_Z = (SCULPT_HALF_Z * 2) / (GRID_Z - 1);

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const smoothstep = (e0, e1, x) => {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
};

// Polynomial smooth min/max for organic fused bone & tallow contours.
export function smin(a, b, k) {
  if (k <= 0) return Math.min(a, b);
  const h = clamp(0.5 + (0.5 * (b - a)) / k, 0, 1);
  return b * (1 - h) + a * h - k * h * (1 - h);
}

export function smax(a, b, k) {
  return -smin(-a, -b, k);
}

// Distance from point (px, pz) to line segment (ax, az)-(bx, bz).
function segDist(px, pz, ax, az, bx, bz) {
  const abx = bx - ax;
  const abz = bz - az;
  const apx = px - ax;
  const apz = pz - az;
  const lenSq = abx * abx + abz * abz;
  const t = lenSq > 1e-8 ? clamp((apx * abx + apz * abz) / lenSq, 0, 1) : 0;
  const dx = apx - abx * t;
  const dz = apz - abz * t;
  return Math.hypot(dx, dz);
}

// Minimum distance from (px, pz) to a polyline stroke.
function polylineDist(px, pz, pts) {
  if (!pts.length) return 999;
  if (pts.length === 1) return Math.hypot(px - pts[0][0], pz - pts[0][1]);
  let best = 999;
  for (let i = 0; i < pts.length - 1; i += 1) {
    const d = segDist(
      px,
      pz,
      pts[i][0],
      pts[i][1],
      pts[i + 1][0],
      pts[i + 1][1]
    );
    if (d < best) best = d;
  }
  return best;
}

export function createSdfField() {
  const count = GRID_X * GRID_Z;
  return {
    nx: GRID_X,
    nz: GRID_Z,
    sdf: new Float32Array(count),
    tier: new Float32Array(count),
    weights: [
      new Float32Array(count),
      new Float32Array(count),
      new Float32Array(count),
      new Float32Array(count),
    ],
    hasContent: false,
  };
}

// Expands mirrored strokes into concrete polylines with AABB bounds for fast eval.
function prepareStrokes(strokes) {
  const prepared = [];
  const pushOne = (stroke, flipX) => {
    const pts = flipX ? stroke.points.map(([x, z]) => [-x, z]) : stroke.points;
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (let i = 0; i < pts.length; i += 1) {
      const [x, z] = pts[i];
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (z < minZ) minZ = z;
      if (z > maxZ) maxZ = z;
    }
    const pad = stroke.radius + 0.45;
    prepared.push({
      tool: stroke.tool,
      brushIdx: BRUSH_INDEX[stroke.brush] ?? 1,
      radius: stroke.radius,
      strength: stroke.strength ?? 1,
      pts,
      minX: minX - pad,
      maxX: maxX + pad,
      minZ: minZ - pad,
      maxZ: maxZ + pad,
    });
  };
  for (let i = 0; i < strokes.length; i += 1) {
    const s = strokes[i];
    if (!s.points || s.points.length === 0) continue;
    pushOne(s, false);
    if (s.mirror) pushOne(s, true);
  }
  return prepared;
}

// Evaluates all painted strokes into the 2D SDF, tier height, and brush weights.
export function evaluateSdfField(field, strokes) {
  const { sdf, tier, weights } = field;
  sdf.fill(6.0);
  tier.fill(0.0);
  for (let b = 0; b < 4; b += 1) weights[b].fill(0.0);

  const list = prepareStrokes(strokes);
  if (list.length === 0) {
    field.hasContent = false;
    return field;
  }

  let anyInside = false;
  for (let iz = 0; iz < GRID_Z; iz += 1) {
    const wz = -SCULPT_HALF_Z + iz * CELL_Z;
    const rowOff = iz * GRID_X;
    for (let ix = 0; ix < GRID_X; ix += 1) {
      const wx = -SCULPT_HALF_X + ix * CELL_X;
      const idx = rowOff + ix;

      let d = 6.0;
      let h = 0.0;
      let w0 = 0;
      let w1 = 0;
      let w2 = 0;
      let w3 = 0;

      for (let s = 0; s < list.length; s += 1) {
        const st = list[s];
        if (wx < st.minX || wx > st.maxX || wz < st.minZ || wz > st.maxZ) {
          continue;
        }
        const raw = polylineDist(wx, wz, st.pts) - st.radius;

        if (st.tool === 'draw') {
          d = smin(d, raw, 0.22);
          const infl = smoothstep(0.28, -0.18, raw);
          if (infl > 0) {
            const boost = infl * 0.26 * st.strength;
            if (st.brushIdx === 0) w0 += infl;
            else if (st.brushIdx === 1) w1 += infl;
            else if (st.brushIdx === 2) w2 += infl;
            else w3 += infl;
            h = Math.max(h, boost);
          }
        } else if (st.tool === 'raise') {
          // Raise gently widens the base if nearby and builds sculptural height tiers.
          const infl = smoothstep(0.2, -0.22, raw);
          if (infl > 0) {
            h += infl * 0.48 * st.strength;
            d = smin(d, raw + 0.04, 0.24);
            if (st.brushIdx === 0) w0 += infl * 0.65;
            else if (st.brushIdx === 1) w1 += infl * 0.65;
            else if (st.brushIdx === 2) w2 += infl * 0.65;
            else w3 += infl * 0.65;
          }
        } else if (st.tool === 'erase') {
          d = smax(d, -raw, 0.14);
          const cut = smoothstep(0.16, -0.1, raw);
          if (cut > 0) {
            h *= 1 - cut;
          }
        }
      }

      // Softly clip inside the surgical tray's interior rounded wall boundary.
      const trayClip = roundedRectSdf(
        wx,
        wz,
        SCULPT_HALF_X - 0.08,
        SCULPT_HALF_Z - 0.08,
        0.52
      );
      d = smax(d, trayClip, 0.1);

      if (d < 0) {
        anyInside = true;
        // Organic doming: interior rises gently from the tray perimeter.
        const dome = smoothstep(0, 0.62, -d) * 0.36;
        h = clamp(h + dome, 0.06, 2.65);
      } else {
        h = 0;
      }

      sdf[idx] = d;
      tier[idx] = h;
      const wSum = w0 + w1 + w2 + w3;
      if (wSum > 1e-5) {
        weights[0][idx] = w0 / wSum;
        weights[1][idx] = w1 / wSum;
        weights[2][idx] = w2 / wSum;
        weights[3][idx] = w3 / wSum;
      }
    }
  }

  field.hasContent = anyInside;
  return field;
}

// Bilinear field query at arbitrary world (x, z) with finite-difference normal.
export function sampleField(field, x, z) {
  const fx = (x + SCULPT_HALF_X) / CELL_X;
  const fz = (z + SCULPT_HALF_Z) / CELL_Z;
  if (fx < 0 || fx > GRID_X - 1 || fz < 0 || fz > GRID_Z - 1) {
    return {
      sdf: 6,
      tier: 0,
      nx: 0,
      nz: 1,
      brush: 'marrow',
      weights: [0, 1, 0, 0],
    };
  }
  const ix = Math.min(GRID_X - 2, Math.max(0, Math.floor(fx)));
  const iz = Math.min(GRID_Z - 2, Math.max(0, Math.floor(fz)));
  const tx = fx - ix;
  const tz = fz - iz;

  const i00 = iz * GRID_X + ix;
  const i10 = i00 + 1;
  const i01 = i00 + GRID_X;
  const i11 = i01 + 1;

  const bilerp = (arr) =>
    (arr[i00] * (1 - tx) + arr[i10] * tx) * (1 - tz) +
    (arr[i01] * (1 - tx) + arr[i11] * tx) * tz;

  const sdfVal = bilerp(field.sdf);
  const tierVal = bilerp(field.tier);

  // Outward SDF gradient normal.
  const gx =
    ((field.sdf[i10] - field.sdf[i00]) * (1 - tz) +
      (field.sdf[i11] - field.sdf[i01]) * tz) /
    CELL_X;
  const gz =
    ((field.sdf[i01] - field.sdf[i00]) * (1 - tx) +
      (field.sdf[i11] - field.sdf[i10]) * tx) /
    CELL_Z;
  const glen = Math.hypot(gx, gz);
  const nx = glen > 1e-5 ? gx / glen : 0;
  const nz = glen > 1e-5 ? gz / glen : 1;

  const w0 = bilerp(field.weights[0]);
  const w1 = bilerp(field.weights[1]);
  const w2 = bilerp(field.weights[2]);
  const w3 = bilerp(field.weights[3]);
  let bestIdx = 1;
  let bestW = w1;
  if (w0 > bestW) {
    bestW = w0;
    bestIdx = 0;
  }
  if (w2 > bestW) {
    bestW = w2;
    bestIdx = 2;
  }
  if (w3 > bestW) {
    bestIdx = 3;
  }

  return {
    sdf: sdfVal,
    tier: tierVal,
    nx,
    nz,
    brush: BRUSH_IDS[bestIdx],
    weights: [w0, w1, w2, w3],
  };
}

// Extracts iso-contour sample points along `sdf === isoLevel` via marching
// squares edge crossings, deduplicated onto spatial bins for crisp rim courses.
export function extractContourPoints(field, isoLevel = -0.02) {
  const { sdf } = field;
  const pts = [];
  for (let iz = 0; iz < GRID_Z - 1; iz += 1) {
    const z0 = -SCULPT_HALF_Z + iz * CELL_Z;
    for (let ix = 0; ix < GRID_X - 1; ix += 1) {
      const i00 = iz * GRID_X + ix;
      const v00 = sdf[i00] - isoLevel;
      const v10 = sdf[i00 + 1] - isoLevel;
      const v01 = sdf[i00 + GRID_X] - isoLevel;
      const v11 = sdf[i00 + GRID_X + 1] - isoLevel;

      const neg =
        (v00 < 0 ? 1 : 0) +
        (v10 < 0 ? 1 : 0) +
        (v01 < 0 ? 1 : 0) +
        (v11 < 0 ? 1 : 0);
      if (neg === 0 || neg === 4) continue;

      const x0 = -SCULPT_HALF_X + ix * CELL_X;
      let sx = 0;
      let sz = 0;
      let hits = 0;
      const checkEdge = (a, b, ax, az, bx, bz) => {
        if (a < 0 === b < 0) return;
        const t = a / (a - b);
        sx += ax + (bx - ax) * t;
        sz += az + (bz - az) * t;
        hits += 1;
      };
      checkEdge(v00, v10, x0, z0, x0 + CELL_X, z0);
      checkEdge(v10, v11, x0 + CELL_X, z0, x0 + CELL_X, z0 + CELL_Z);
      checkEdge(v11, v01, x0 + CELL_X, z0 + CELL_Z, x0, z0 + CELL_Z);
      checkEdge(v01, v00, x0, z0 + CELL_Z, x0, z0);

      if (hits > 0) {
        const cx = sx / hits;
        const cz = sz / hits;
        const info = sampleField(field, cx, cz);
        pts.push({
          x: cx,
          z: cz,
          nx: info.nx,
          nz: info.nz,
          tx: -info.nz,
          tz: info.nx,
          tier: info.tier,
          brush: info.brush,
          cellKey: `${ix}_${iz}`,
        });
      }
    }
  }
  return pts;
}
