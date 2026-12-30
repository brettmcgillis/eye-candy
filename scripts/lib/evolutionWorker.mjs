import { parentPort } from 'node:worker_threads';

import { handleEvaluatorMessage } from '../../src/modules/evolution/train/evaluator.mjs';

const state = {};

parentPort.on('message', ({ id, message }) => {
  try {
    parentPort.postMessage({
      id,
      reply: handleEvaluatorMessage(state, message),
    });
  } catch (error) {
    parentPort.postMessage({
      id,
      reply: { type: 'error', error: String(error?.stack ?? error) },
    });
  }
});
