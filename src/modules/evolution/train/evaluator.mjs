import { buildBody } from '../body/buildBody.mjs';
import { noiseVector, perturbed } from './es.mjs';
import evaluateTheta from './evaluate.mjs';

const bodyCache = new Map();

export function bodyFor(genome) {
  const key = JSON.stringify(genome);
  if (!bodyCache.has(key)) bodyCache.set(key, buildBody(genome));
  return bodyCache.get(key);
}

export function createEvaluator(job) {
  const roster = job.roster.map((member) => ({
    body: bodyFor(member.genome),
    brain: member.brain,
  }));
  const resolved = { ...job, roster };
  const scratch = { plus: null, minus: null };
  return {
    setBrain(k, brain) {
      roster[k] = { ...roster[k], brain };
    },
    evalPairs({ theta, generation, sigma, pairs, salt }) {
      const dim = theta.length;
      if (!scratch.plus || scratch.plus.length !== dim) {
        scratch.plus = new Float64Array(dim);
        scratch.minus = new Float64Array(dim);
      }
      return pairs.map((pair) => {
        const eps = noiseVector(generation, pair, dim, salt);
        perturbed(theta, eps, sigma, 1, scratch.plus);
        perturbed(theta, eps, sigma, -1, scratch.minus);
        return {
          pair,
          plus: evaluateTheta(resolved, scratch.plus, generation),
          minus: evaluateTheta(resolved, scratch.minus, generation),
        };
      });
    },
    evalTheta({ theta, generation }) {
      return evaluateTheta(resolved, theta, generation);
    },
  };
}

export function handleEvaluatorMessage(state, message) {
  if (message.type === 'init') {
    state.evaluator = createEvaluator(message.job);
    return { type: 'ready' };
  }
  if (message.type === 'brain') {
    state.evaluator.setBrain(message.index, message.brain);
    return { type: 'ok' };
  }
  if (message.type === 'eval') {
    return { type: 'results', results: state.evaluator.evalPairs(message) };
  }
  if (message.type === 'score') {
    return { type: 'score', score: state.evaluator.evalTheta(message) };
  }
  return { type: 'error', error: `unknown message ${message.type}` };
}
