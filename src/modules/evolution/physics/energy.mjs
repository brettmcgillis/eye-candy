import accumulateArena from './arena.mjs';
import { accumulateContacts } from './contacts.mjs';
import { accumulateTets } from './tetEnergy.mjs';

const FRICTION_EPS = 1e-2;

function accumulateMuscles(body, off, a, kMuscle, x, grad) {
  const { muscles, l0, muscleStart } = body;
  const count = l0.length;
  const base = off * 3;
  let energy = 0;
  for (let i = 0; i < count; i += 1) {
    const i1 = base + muscles[i * 2] * 3;
    const i2 = base + muscles[i * 2 + 1] * 3;
    const dx = x[i2] - x[i1];
    const dy = x[i2 + 1] - x[i1 + 1];
    const dz = x[i2 + 2] - x[i1 + 2];
    const l = Math.sqrt(dx * dx + dy * dy + dz * dz + 1e-6);
    const al0 = a[muscleStart + i] * l0[i];
    const dl = (l - al0) / al0;
    energy += 0.5 * kMuscle * dl * dl;
    if (grad) {
      const s = (kMuscle * dl) / (al0 * l);
      grad[i2] += s * dx;
      grad[i2 + 1] += s * dy;
      grad[i2 + 2] += s * dz;
      grad[i1] -= s * dx;
      grad[i1 + 1] -= s * dy;
      grad[i1 + 2] -= s * dz;
    }
  }
  return energy;
}

function accumulateGround(world, island, x, grad) {
  const { g, kCollision, kFriction, h } = world;
  const { n, mass, pos0 } = island;
  let energy = 0;
  for (let i = 0; i < n; i += 1) {
    const o = i * 3;
    const py = x[o + 1];
    energy += mass[i] * g * py;
    if (grad) grad[o + 1] += mass[i] * g;
    if (py < 0) {
      energy += kCollision * py * py;
      if (grad) grad[o + 1] += 2 * kCollision * py;
    }
    const depth = FRICTION_EPS - pos0[o + 1];
    if (depth > 0) {
      const vx = (x[o] - pos0[o]) / h;
      const vz = (x[o + 2] - pos0[o + 2]) / h;
      energy += kFriction * (vx * vx + vz * vz) * depth;
      if (grad) {
        const s = (2 * kFriction * depth) / h;
        grad[o] += s * vx;
        grad[o + 2] += s * vz;
      }
    }
  }
  return energy;
}

function potentialEnergy(world, island, x, grad) {
  let energy = 0;
  for (let k = 0; k < island.bodies.length; k += 1) {
    const body = world.bodies[island.bodies[k]];
    const off = island.offsets[k];
    energy += accumulateMuscles(body, off, world.a, world.kMuscle, x, grad);
    energy += accumulateTets(body, off, x, grad);
  }
  return (
    energy +
    accumulateGround(world, island, x, grad) +
    accumulateContacts(world, island, x, grad) +
    accumulateArena(world.arena, island, x, grad)
  );
}

export default function backwardEulerLoss(world, island, x, grad) {
  const { h } = world;
  const { n, mass, pos0, vel0 } = island;
  const h2 = h * h;
  if (grad) grad.fill(0, 0, n * 3);
  const potential = potentialEnergy(world, island, x, grad) * h2;
  let inertial = 0;
  for (let i = 0; i < n; i += 1) {
    const m = mass[i];
    for (let j = 0; j < 3; j += 1) {
      const o = i * 3 + j;
      const d = x[o] - (pos0[o] + h * vel0[o]);
      inertial += m * d * d;
      if (grad) grad[o] = grad[o] * h2 + m * d;
    }
  }
  return 0.5 * inertial + potential;
}
