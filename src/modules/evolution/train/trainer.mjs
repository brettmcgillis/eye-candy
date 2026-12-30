import { createEs, esUpdate } from './es.mjs';

export default function createTrainer({
  job,
  theta,
  es: esOptions = {},
  pool,
  salt = 'es',
}) {
  const es = createEs(theta, esOptions);
  const broadcast = (message) =>
    Promise.all(
      Array.from({ length: pool.size }, (_, i) => pool.send(i, message))
    );
  let ready = null;
  const init = () => {
    ready = ready ?? broadcast({ type: 'init', job });
    return ready;
  };

  const syncOpponents = async () => {
    const opponents = job.selfPlay?.opponents ?? [];
    if (opponents.length === 0) return;
    const brain = {
      ...job.roster[job.learners[0]].brain,
      params: Float64Array.from(es.theta),
    };
    await Promise.all(
      opponents.map((index) => broadcast({ type: 'brain', index, brain }))
    );
  };

  return {
    es,
    async generation() {
      await init();
      const every = job.selfPlay?.every ?? 0;
      if (every > 0 && es.generation % every === 0) await syncOpponents();
      const buckets = Array.from({ length: pool.size }, () => []);
      for (let p = 0; p < es.pairs; p += 1) buckets[p % pool.size].push(p);
      const replies = await Promise.all(
        buckets.map((pairs, i) =>
          pairs.length === 0
            ? { results: [] }
            : pool.send(i, {
                type: 'eval',
                theta: es.theta,
                generation: es.generation,
                sigma: es.sigma,
                pairs,
                salt,
              })
        )
      );
      return esUpdate(
        es,
        replies.flatMap((reply) => reply.results),
        salt
      );
    },
    async score(generation = 0) {
      await init();
      const reply = await pool.send(0, {
        type: 'score',
        theta: es.theta,
        generation,
      });
      return reply.score;
    },
  };
}
