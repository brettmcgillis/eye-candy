import { gatherContacts } from './contacts.mjs';
import { islandsOf, solveIsland } from './islands.mjs';
import { restShapeInverse } from './tetEnergy.mjs';

export const PHYSICS_DEFAULTS = {
  h: 0.033,
  g: 9.8,
  kMuscle: 1000,
  kCollision: 14000,
  kFriction: 300,
  kContact: 3000,
  maxIters: 40,
  tol: 1e-2,
};

function placeBody(body, { x = 0, z = 0, yaw = 0, lift = 0 }) {
  const out = new Float64Array(body.pos.length);
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  for (let i = 0; i < body.pos.length; i += 3) {
    const px = body.pos[i];
    const pz = body.pos[i + 2];
    out[i] = x + c * px + s * pz;
    out[i + 1] = body.pos[i + 1] + lift;
    out[i + 2] = z - s * px + c * pz;
  }
  return out;
}

export function createWorld({ bodies, arena = null, params = {} }) {
  const p = { ...PHYSICS_DEFAULTS, ...params };
  const n = bodies.reduce((sum, b) => sum + b.body.pos.length / 3, 0);
  const muscleCount = bodies.reduce((sum, b) => sum + b.body.l0.length, 0);
  const world = {
    ...p,
    arena,
    n,
    muscleCount,
    bodyCount: bodies.length,
    pos0: new Float64Array(n * 3),
    vel0: new Float64Array(n * 3),
    mass: new Float64Array(n),
    radius: new Float64Array(n),
    bodyOf: new Int32Array(n),
    a: new Float64Array(muscleCount).fill(1),
    contactPairs: new Int32Array(1024),
    contactCount: 0,
    bodies: [],
    scratch: new Map(),
    time: 0,
  };
  let v = 0;
  let m = 0;
  bodies.forEach((entry, index) => {
    const { body } = entry;
    const vc = body.pos.length / 3;
    world.pos0.set(placeBody(body, entry), v * 3);
    world.mass.fill(body.vertexMass, v, v + vc);
    world.radius.fill(body.contactRadius, v, v + vc);
    world.bodyOf.fill(index, v, v + vc);
    world.bodies.push({
      ...entry,
      tets: body.tets,
      rsi: restShapeInverse(body.pos, body.tets, body.tets.length / 4),
      mu: body.mu,
      lambda: body.lambda,
      muscles: body.muscles,
      l0: body.l0,
      vertexStart: v,
      vertexCount: vc,
      muscleStart: m,
      muscleCount: body.l0.length,
    });
    v += vc;
    m += body.l0.length;
  });
  return world;
}

export function stepWorld(world) {
  gatherContacts(world);
  let iters = 0;
  islandsOf(world).forEach((island) => {
    iters = Math.max(iters, solveIsland(world, island));
  });
  world.time += world.h;
  return iters;
}

export function bodyCentroid(world, bodyIndex, out = [0, 0, 0]) {
  const { vertexStart, vertexCount } = world.bodies[bodyIndex];
  out[0] = 0;
  out[1] = 0;
  out[2] = 0;
  for (let i = vertexStart; i < vertexStart + vertexCount; i += 1) {
    out[0] += world.pos0[i * 3];
    out[1] += world.pos0[i * 3 + 1];
    out[2] += world.pos0[i * 3 + 2];
  }
  out[0] /= vertexCount;
  out[1] /= vertexCount;
  out[2] /= vertexCount;
  return out;
}

export function resetBody(world, bodyIndex, placement) {
  const entry = world.bodies[bodyIndex];
  const placed = placeBody(entry.body, placement);
  world.pos0.set(placed, entry.vertexStart * 3);
  world.vel0.fill(
    0,
    entry.vertexStart * 3,
    (entry.vertexStart + entry.vertexCount) * 3
  );
}
