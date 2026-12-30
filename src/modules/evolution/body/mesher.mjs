/* eslint-disable no-bitwise */
import { tetVolume } from '../physics/tetEnergy.mjs';

const EVEN = [
  [1, 2, 4, 7],
  [0, 1, 2, 4],
  [3, 1, 2, 7],
  [5, 1, 4, 7],
  [6, 2, 4, 7],
];
const ODD = [
  [0, 3, 5, 6],
  [1, 0, 3, 5],
  [2, 0, 3, 6],
  [4, 0, 5, 6],
  [7, 3, 5, 6],
];

function gradient(sdf, x, y, z, e) {
  const gx = sdf(x + e, y, z) - sdf(x - e, y, z);
  const gy = sdf(x, y + e, z) - sdf(x, y - e, z);
  const gz = sdf(x, y, z + e) - sdf(x, y, z - e);
  const len = Math.hypot(gx, gy, gz) || 1;
  return [gx / len, gy / len, gz / len];
}

function voxelize(sdf, bounds, cell) {
  const [min, max] = bounds;
  const dims = [0, 1, 2].map((k) => Math.ceil((max[k] - min[k]) / cell) + 1);
  const keyOf = (i, j, k) => (i * (dims[1] + 1) + j) * (dims[2] + 1) + k;
  const vertexIndex = new Map();
  const pos = [];
  const tets = [];
  const vertex = (i, j, k) => {
    const key = keyOf(i, j, k);
    let id = vertexIndex.get(key);
    if (id === undefined) {
      id = pos.length / 3;
      vertexIndex.set(key, id);
      pos.push(min[0] + i * cell, min[1] + j * cell, min[2] + k * cell);
    }
    return id;
  };
  for (let i = 0; i < dims[0]; i += 1) {
    for (let j = 0; j < dims[1]; j += 1) {
      for (let k = 0; k < dims[2]; k += 1) {
        const cx = min[0] + (i + 0.5) * cell;
        const cy = min[1] + (j + 0.5) * cell;
        const cz = min[2] + (k + 0.5) * cell;
        if (sdf(cx, cy, cz) < 0) {
          const corners = [];
          for (let c = 0; c < 8; c += 1) {
            corners.push(vertex(i + (c & 1), j + ((c >> 1) & 1), k + (c >> 2)));
          }
          const pattern = (i + j + k) % 2 === 0 ? EVEN : ODD;
          pattern.forEach((tet) => tets.push(tet.map((c) => corners[c])));
        }
      }
    }
  }
  return { pos, tets };
}

function boundaryFaces(tets) {
  const counts = new Map();
  tets.forEach((tet) => {
    [
      [0, 2, 1],
      [0, 1, 3],
      [0, 3, 2],
      [1, 2, 3],
    ].forEach(([a, b, c]) => {
      const face = [tet[a], tet[b], tet[c]];
      const key = [...face].sort((p, q) => p - q).join(',');
      const entry = counts.get(key);
      if (entry) entry.count += 1;
      else counts.set(key, { count: 1, face });
    });
  });
  return [...counts.values()].filter((f) => f.count === 1).map((f) => f.face);
}

function orient(pos, tets) {
  return tets.map((tet) =>
    tetVolume(pos, ...tet) < 0 ? [tet[0], tet[2], tet[1], tet[3]] : tet
  );
}

function minVolumeAround(pos, tets, incident, v) {
  let min = Infinity;
  incident[v].forEach((t) => {
    min = Math.min(min, tetVolume(pos, ...tets[t]));
  });
  return min;
}

function snap(pos, tets, sdf, cell, iterations) {
  const faces = boundaryFaces(tets);
  const onSurface = new Set(faces.flat());
  const incident = Array.from({ length: pos.length / 3 }, () => []);
  tets.forEach((tet, t) => tet.forEach((v) => incident[v].push(t)));
  const floor = (cell * cell * cell) / 6 / 5;
  for (let it = 0; it < iterations; it += 1) {
    onSurface.forEach((v) => {
      const o = v * 3;
      const d = sdf(pos[o], pos[o + 1], pos[o + 2]);
      const step = Math.max(-0.5 * cell, Math.min(0.5 * cell, d)) * 0.5;
      const [gx, gy, gz] = gradient(
        sdf,
        pos[o],
        pos[o + 1],
        pos[o + 2],
        cell * 0.1
      );
      const old = [pos[o], pos[o + 1], pos[o + 2]];
      pos[o] -= gx * step;
      pos[o + 1] -= gy * step;
      pos[o + 2] -= gz * step;
      if (minVolumeAround(pos, tets, incident, v) < floor) {
        [pos[o], pos[o + 1], pos[o + 2]] = old;
      }
    });
  }
  return faces;
}

function keepLargestComponent(pos, tets) {
  const parent = Array.from({ length: pos.length / 3 }, (_, i) => i);
  const find = (i) => {
    let r = i;
    while (parent[r] !== r) r = parent[r];
    parent[i] = r;
    return r;
  };
  tets.forEach((tet) =>
    tet.forEach((v) => {
      parent[find(v)] = find(tet[0]);
    })
  );
  const sizes = new Map();
  tets.forEach((tet) => {
    const r = find(tet[0]);
    sizes.set(r, (sizes.get(r) || 0) + 1);
  });
  const best = [...sizes.entries()].sort((p, q) => q[1] - p[1])[0][0];
  return tets.filter((tet) => find(tet[0]) === best);
}

function compact(pos, tets) {
  const remap = new Map();
  const out = [];
  const mapped = tets.map((tet) =>
    tet.map((v) => {
      if (!remap.has(v)) {
        remap.set(v, out.length / 3);
        out.push(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]);
      }
      return remap.get(v);
    })
  );
  return { pos: out, tets: mapped };
}

export default function meshShape(
  sdf,
  bounds,
  cell,
  { snapIterations = 6 } = {}
) {
  const voxels = voxelize(sdf, bounds, cell);
  if (voxels.tets.length === 0) return null;
  const { pos, tets } = compact(
    voxels.pos,
    keepLargestComponent(voxels.pos, voxels.tets)
  );
  const oriented = orient(pos, tets);
  const faces = snap(pos, oriented, sdf, cell, snapIterations);
  return { pos, tets: oriented, faces };
}
