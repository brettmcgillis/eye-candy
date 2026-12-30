const round = (v) => Math.round(v * 1e5) / 1e5;

export function brainRecord({ recipe, theta, history }) {
  const member = recipe.job.roster[recipe.job.learners[0]];
  return {
    name: recipe.name,
    task: recipe.job.task,
    genome: member.genome,
    brain: { ...member.brain, params: Array.from(theta, round) },
    training: {
      generations: history.length,
      es: recipe.es,
      steps: recipe.job.steps,
      episodes: recipe.job.episodes,
      history: history.map((h) => [h.generation, round(h.mean), round(h.best)]),
    },
  };
}

export function brainFromRecord(record) {
  return { ...record.brain, params: Float64Array.from(record.brain.params) };
}
