import { createRng } from '../rng.mjs';
import meshShape from './mesher.mjs';
import { planShape } from './plans.mjs';
import { ellipsoid } from './shapes.mjs';

export const VERTEX_MASS = 6.0714287757873535;

export const DEFAULT_GENOME = {
  plan: 'blob',
  size: 1,
  width: 1.9,
  height: 1.7,
  length: 2.1,
  legLength: 0.45,
  legThickness: 0.26,
  splay: 0.25,
  segments: 4,
  cell: 0.42,
  muscleDensity: 0.6,
  stiffness: 1,
  seed: 'body',
};

function uniqueEdges(tets) {
  const seen = new Set();
  const edges = [];
  tets.forEach((tet) => {
    for (let a = 0; a < 4; a += 1) {
      for (let b = a + 1; b < 4; b += 1) {
        const i = Math.min(tet[a], tet[b]);
        const j = Math.max(tet[a], tet[b]);
        const key = i * 65536 + j;
        if (!seen.has(key)) {
          seen.add(key);
          edges.push(i, j);
        }
      }
    }
  });
  return edges;
}

function settle(pos) {
  let minY = Infinity;
  let cx = 0;
  let cz = 0;
  const n = pos.length / 3;
  for (let i = 0; i < n; i += 1) {
    minY = Math.min(minY, pos[i * 3 + 1]);
    cx += pos[i * 3];
    cz += pos[i * 3 + 2];
  }
  cx /= n;
  cz /= n;
  for (let i = 0; i < n; i += 1) {
    pos[i * 3] -= cx;
    pos[i * 3 + 1] -= minY - 0.02;
    pos[i * 3 + 2] -= cz;
  }
}

function frameVertices(pos) {
  const n = pos.length / 3;
  let cy = 0;
  for (let i = 0; i < n; i += 1) cy += pos[i * 3 + 1];
  cy /= n;
  let center = 0;
  let forward = 0;
  let bestCenter = Infinity;
  let bestForward = -Infinity;
  for (let i = 0; i < n; i += 1) {
    const x = pos[i * 3];
    const y = pos[i * 3 + 1];
    const z = pos[i * 3 + 2];
    const dc = x * x + (y - cy) * (y - cy) + z * z;
    if (dc < bestCenter) {
      bestCenter = dc;
      center = i;
    }
    const score = z - 2 * Math.abs(x) - Math.abs(y - cy);
    if (score > bestForward) {
      bestForward = score;
      forward = i;
    }
  }
  return { centerVertex: center, forwardVertex: forward };
}

function finishBody(
  mesh,
  { muscleDensity, stiffness, seed, cell, vertexMass }
) {
  const pos = Float64Array.from(mesh.pos);
  settle(pos);
  const edges = uniqueEdges(mesh.tets);
  const rng = createRng(`${seed}:muscles`);
  const muscles = [];
  for (let e = 0; e < edges.length; e += 2) {
    if (rng.next() < muscleDensity) muscles.push(edges[e], edges[e + 1]);
  }
  const l0 = new Float64Array(muscles.length / 2);
  for (let m = 0; m < l0.length; m += 1) {
    const i = muscles[m * 2] * 3;
    const j = muscles[m * 2 + 1] * 3;
    l0[m] = Math.hypot(
      pos[j] - pos[i],
      pos[j + 1] - pos[i + 1],
      pos[j + 2] - pos[i + 2]
    );
  }
  return {
    pos,
    tets: Int32Array.from(mesh.tets.flat()),
    faces: Int32Array.from(mesh.faces.flat()),
    edges: Int32Array.from(edges),
    muscles: Int32Array.from(muscles),
    l0,
    mu: 500 * stiffness,
    lambda: 1000 * stiffness,
    vertexMass,
    contactRadius: cell * 0.42,
    ...frameVertices(pos),
  };
}

export function buildBody(genome = DEFAULT_GENOME) {
  const g = { ...DEFAULT_GENOME, ...genome };
  const { sdf, bounds } = planShape(g);
  const mesh = meshShape(sdf, bounds, g.cell * g.size);
  if (!mesh) return null;
  return finishBody(mesh, {
    ...g,
    cell: g.cell * g.size,
    vertexMass: VERTEX_MASS,
  });
}

export function buildBall({
  radius = 0.5,
  cell = 0.3,
  mass = 1.5,
  stiffness = 2,
} = {}) {
  const sdf = ellipsoid(0, radius, 0, radius, radius, radius);
  const bounds = [
    [-radius - cell, -cell, -radius - cell],
    [radius + cell, radius * 2 + cell, radius + cell],
  ];
  const mesh = meshShape(sdf, bounds, cell, { snapIterations: 10 });
  return finishBody(mesh, {
    muscleDensity: 0,
    stiffness,
    seed: 'ball',
    cell,
    vertexMass: mass,
  });
}
