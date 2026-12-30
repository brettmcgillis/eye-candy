import { createRng } from '../rng.mjs';

export const ES_DEFAULTS = {
  sigma: 0.04,
  learningRate: 0.03,
  pairs: 24,
  weightDecay: 0.005,
};

export function createEs(theta, options = {}) {
  const o = { ...ES_DEFAULTS, ...options };
  return {
    ...o,
    theta: Float64Array.from(theta),
    m: new Float64Array(theta.length),
    v: new Float64Array(theta.length),
    generation: 0,
    history: [],
  };
}

export function noiseVector(generation, pair, dim, salt = '') {
  const rng = createRng(`noise:${salt}:${generation}:${pair}`);
  const eps = new Float64Array(dim);
  for (let i = 0; i < dim; i += 1) eps[i] = rng.gaussian();
  return eps;
}

export function perturbed(
  theta,
  eps,
  sigma,
  sign,
  out = new Float64Array(theta.length)
) {
  for (let i = 0; i < theta.length; i += 1)
    out[i] = theta[i] + sign * sigma * eps[i];
  return out;
}

function centeredRanks(values) {
  const order = values.map((v, i) => [v, i]).sort((p, q) => p[0] - q[0]);
  const ranks = new Float64Array(values.length);
  order.forEach(([, i], r) => {
    ranks[i] = r / (values.length - 1) - 0.5;
  });
  return ranks;
}

export function esUpdate(es, results, salt = '') {
  const dim = es.theta.length;
  const flat = results.flatMap((r) => [r.plus, r.minus]);
  const ranks = centeredRanks(flat);
  const grad = new Float64Array(dim);
  results.forEach((r, k) => {
    const w = ranks[k * 2] - ranks[k * 2 + 1];
    const eps = noiseVector(es.generation, r.pair, dim, salt);
    for (let i = 0; i < dim; i += 1) grad[i] += w * eps[i];
  });
  const scale = 1 / (results.length * 2 * es.sigma);
  const b1 = 0.9;
  const b2 = 0.999;
  const t = es.generation + 1;
  for (let i = 0; i < dim; i += 1) {
    const gi = -grad[i] * scale + es.weightDecay * es.theta[i];
    es.m[i] = b1 * es.m[i] + (1 - b1) * gi;
    es.v[i] = b2 * es.v[i] + (1 - b2) * gi * gi;
    const mh = es.m[i] / (1 - b1 ** t);
    const vh = es.v[i] / (1 - b2 ** t);
    es.theta[i] -= (es.learningRate * mh) / (Math.sqrt(vh) + 1e-8);
  }
  const mean = flat.reduce((s, v) => s + v, 0) / flat.length;
  const best = Math.max(...flat);
  es.history.push({ generation: es.generation, mean, best });
  es.generation += 1;
  return { mean, best };
}
