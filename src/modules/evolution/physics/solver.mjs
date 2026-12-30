import backwardEulerLoss from './energy.mjs';

const HISTORY = 6;

function dot(a, b, len) {
  let s = 0;
  for (let i = 0; i < len; i += 1) s += a[i] * b[i];
  return s;
}

export function createSolverScratch(dof) {
  return {
    grad: new Float64Array(dof),
    gradTrial: new Float64Array(dof),
    dir: new Float64Array(dof),
    trial: new Float64Array(dof),
    s: Array.from({ length: HISTORY }, () => new Float64Array(dof)),
    y: Array.from({ length: HISTORY }, () => new Float64Array(dof)),
    rho: new Float64Array(HISTORY),
    alpha: new Float64Array(HISTORY),
  };
}

function twoLoop(scratch, dof, count, head, invMass) {
  const { dir, grad, s, y, rho, alpha } = scratch;
  for (let i = 0; i < dof; i += 1) dir[i] = -grad[i];
  for (let k = 0; k < count; k += 1) {
    const idx = (head - 1 - k + HISTORY) % HISTORY;
    alpha[idx] = rho[idx] * dot(s[idx], dir, dof);
    const yi = y[idx];
    const a = alpha[idx];
    for (let i = 0; i < dof; i += 1) dir[i] -= a * yi[i];
  }
  let gamma = 1;
  if (count > 0) {
    const idx = (head - 1 + HISTORY) % HISTORY;
    const yi = y[idx];
    let yMy = 0;
    for (let i = 0; i < dof; i += 1) yMy += yi[i] * yi[i] * invMass[i];
    gamma = dot(s[idx], yi, dof) / yMy;
  }
  for (let i = 0; i < dof; i += 1) dir[i] *= gamma * invMass[i];
  for (let k = count - 1; k >= 0; k -= 1) {
    const idx = (head - 1 - k + HISTORY) % HISTORY;
    const beta = rho[idx] * dot(y[idx], dir, dof);
    const si = s[idx];
    const d = alpha[idx] - beta;
    for (let i = 0; i < dof; i += 1) dir[i] += d * si[i];
  }
}

export function minimize(world, island, x, scratch, { maxIters, tol }) {
  const { grad, gradTrial, dir, trial, s, y, rho } = scratch;
  const { invMassDof } = island;
  const dof = island.n * 3;
  let loss = backwardEulerLoss(world, island, x, grad);
  let count = 0;
  let head = 0;
  let iters = 0;
  for (; iters < maxIters; iters += 1) {
    let gmax = 0;
    for (let i = 0; i < dof; i += 1) gmax = Math.max(gmax, Math.abs(grad[i]));
    if (gmax < tol) break;
    twoLoop(scratch, dof, count, head, invMassDof);
    let slope = dot(dir, grad, dof);
    if (slope >= 0) {
      for (let i = 0; i < dof; i += 1) dir[i] = -grad[i] * invMassDof[i];
      slope = dot(dir, grad, dof);
      count = 0;
    }
    let step = 1;
    let trialLoss = Infinity;
    for (let ls = 0; ls < 20; ls += 1) {
      for (let i = 0; i < dof; i += 1) trial[i] = x[i] + step * dir[i];
      trialLoss = backwardEulerLoss(world, island, trial, gradTrial);
      if (trialLoss <= loss + 1e-4 * step * slope) break;
      step *= 0.3;
    }
    if (!(trialLoss < loss)) break;
    const si = s[head];
    const yi = y[head];
    for (let i = 0; i < dof; i += 1) {
      si[i] = trial[i] - x[i];
      yi[i] = gradTrial[i] - grad[i];
      x[i] = trial[i];
      grad[i] = gradTrial[i];
    }
    const sy = dot(si, yi, dof);
    if (sy > 1e-12) {
      rho[head] = 1 / sy;
      head = (head + 1) % HISTORY;
      count = Math.min(count + 1, HISTORY);
    }
    loss = trialLoss;
  }
  return iters;
}
