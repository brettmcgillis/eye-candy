import { createSolverScratch, minimize } from './solver.mjs';

function makeIsland(world, members) {
  const offsets = [];
  let n = 0;
  members.forEach((b) => {
    offsets.push(n);
    n += world.bodies[b].vertexCount;
  });
  const island = {
    bodies: members,
    offsets,
    n,
    local: new Int32Array(world.bodyCount).fill(-1),
    pos0: new Float64Array(n * 3),
    vel0: new Float64Array(n * 3),
    x: new Float64Array(n * 3),
    mass: new Float64Array(n),
    invMassDof: new Float64Array(n * 3),
    radius: new Float64Array(n),
    pairs: new Int32Array(64),
    pairCount: 0,
  };
  members.forEach((b, k) => {
    const { vertexStart, vertexCount } = world.bodies[b];
    island.local[b] = k;
    island.mass.set(
      world.mass.subarray(vertexStart, vertexStart + vertexCount),
      offsets[k]
    );
    island.radius.set(
      world.radius.subarray(vertexStart, vertexStart + vertexCount),
      offsets[k]
    );
  });
  for (let i = 0; i < n * 3; i += 1)
    island.invMassDof[i] = 1 / island.mass[Math.floor(i / 3)];
  return island;
}

function cachedIsland(world, members) {
  const key = members.join(',');
  let island = world.scratch.get(key);
  if (!island) {
    island = makeIsland(world, members);
    island.solver = createSolverScratch(island.n * 3);
    world.scratch.set(key, island);
  }
  island.pairCount = 0;
  return island;
}

export function islandsOf(world) {
  const parent = Array.from({ length: world.bodyCount }, (_, i) => i);
  const find = (i) => {
    let r = i;
    while (parent[r] !== r) r = parent[r];
    parent[i] = r;
    return r;
  };
  const { contactPairs, contactCount, bodyOf } = world;
  for (let p = 0; p < contactCount; p += 1) {
    const a = find(bodyOf[contactPairs[p * 2]]);
    const b = find(bodyOf[contactPairs[p * 2 + 1]]);
    if (a !== b) parent[Math.max(a, b)] = Math.min(a, b);
  }
  const groups = new Map();
  for (let b = 0; b < world.bodyCount; b += 1) {
    const r = find(b);
    if (!groups.has(r)) groups.set(r, []);
    groups.get(r).push(b);
  }
  const islands = new Map();
  groups.forEach((members, root) =>
    islands.set(root, cachedIsland(world, members))
  );
  for (let p = 0; p < contactCount; p += 1) {
    const gi = contactPairs[p * 2];
    const gj = contactPairs[p * 2 + 1];
    const island = islands.get(find(bodyOf[gi]));
    if (island.pairs.length < (island.pairCount + 1) * 2) {
      const grown = new Int32Array(island.pairs.length * 2);
      grown.set(island.pairs);
      island.pairs = grown;
    }
    const bi = world.bodies[bodyOf[gi]];
    const bj = world.bodies[bodyOf[gj]];
    island.pairs[island.pairCount * 2] =
      island.offsets[island.local[bodyOf[gi]]] + gi - bi.vertexStart;
    island.pairs[island.pairCount * 2 + 1] =
      island.offsets[island.local[bodyOf[gj]]] + gj - bj.vertexStart;
    island.pairCount += 1;
  }
  return [...islands.values()];
}

export function solveIsland(world, island) {
  const { h } = world;
  const { pos0, vel0, x } = island;
  island.bodies.forEach((b, k) => {
    const { vertexStart, vertexCount } = world.bodies[b];
    const from = vertexStart * 3;
    const to = from + vertexCount * 3;
    pos0.set(world.pos0.subarray(from, to), island.offsets[k] * 3);
    vel0.set(world.vel0.subarray(from, to), island.offsets[k] * 3);
  });
  const dof = island.n * 3;
  for (let i = 0; i < dof; i += 1) x[i] = pos0[i] + h * vel0[i];
  const iters = minimize(world, island, x, island.solver, world);
  island.bodies.forEach((b, k) => {
    const { vertexStart, vertexCount } = world.bodies[b];
    const base = island.offsets[k] * 3;
    for (let i = 0; i < vertexCount * 3; i += 1) {
      const gi = vertexStart * 3 + i;
      world.vel0[gi] = (x[base + i] - pos0[base + i]) / h;
      world.pos0[gi] = x[base + i];
    }
  });
  return iters;
}
