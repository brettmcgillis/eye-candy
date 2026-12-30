import { handleEvaluatorMessage } from '@modules/evolution';

const state = {};

globalThis.onmessage = ({ data }) => {
  const { id, message } = data;
  try {
    globalThis.postMessage({
      id,
      reply: handleEvaluatorMessage(state, message),
    });
  } catch (error) {
    globalThis.postMessage({
      id,
      reply: { type: 'error', error: String(error) },
    });
  }
};
