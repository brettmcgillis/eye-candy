/* eslint-disable no-param-reassign */
import { useEffect, useRef, useState } from 'react';

import { createTrainer, makeRecipe } from '@modules/evolution';

function createPool(size) {
  const workers = Array.from(
    { length: size },
    () =>
      new Worker(new URL('../utils/train.worker.js', import.meta.url), {
        type: 'module',
      })
  );
  const pending = new Map();
  let nextId = 0;
  workers.forEach((worker) => {
    worker.onmessage = ({ data }) => {
      const entry = pending.get(data.id);
      pending.delete(data.id);
      if (data.reply.type === 'error')
        entry.reject(new Error(data.reply.error));
      else entry.resolve(data.reply);
    };
  });
  return {
    size,
    send(i, message) {
      const id = nextId;
      nextId += 1;
      return new Promise((resolve, reject) => {
        pending.set(id, { resolve, reject });
        workers[i].postMessage({ id, message });
      });
    },
    close: () => workers.forEach((w) => w.terminate()),
  };
}

export default function useLiveEvolution({
  active,
  genome,
  seedBrain,
  settings,
  onBrain,
}) {
  const [progress, setProgress] = useState(null);
  const onBrainRef = useRef(onBrain);
  const latest = useRef(null);
  onBrainRef.current = onBrain;

  useEffect(() => {
    if (!active || !seedBrain) {
      setProgress(null);
      return undefined;
    }
    const recipe = makeRecipe({ task: 'reach', kind: seedBrain.kind, genome });
    const job = {
      ...recipe.job,
      steps: settings.steps,
      episodes: 1,
      roster: [{ genome, brain: seedBrain }],
    };
    const pool = createPool(settings.workers);
    const trainer = createTrainer({
      job,
      theta: Float64Array.from(seedBrain.params),
      es: {
        pairs: settings.pairs,
        sigma: settings.sigma,
        learningRate: settings.rate,
      },
      pool,
      salt: `live:${Date.now()}`,
    });
    let cancelled = false;
    const loop = async () => {
      while (!cancelled) {
        const started = performance.now();
        // eslint-disable-next-line no-await-in-loop
        const result = await trainer.generation();
        if (cancelled) break;
        const brain = { ...seedBrain, params: Array.from(trainer.es.theta) };
        latest.current = brain;
        onBrainRef.current?.(brain);
        setProgress({
          generation: trainer.es.generation,
          history: trainer.es.history.map((h) => h.mean),
          best: result.best,
          seconds: (performance.now() - started) / 1000,
        });
      }
    };
    loop().catch(() => {});
    return () => {
      cancelled = true;
      pool.close();
    };
  }, [active, genome, seedBrain, settings]);

  return { latestRef: latest, progress };
}
