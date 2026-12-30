import { createMatch, runMatch } from '../match.mjs';

export default function evaluateTheta(job, theta, generation) {
  const { task, roster, options, steps, episodes, learners, physics } = job;
  let total = 0;
  for (let e = 0; e < episodes; e += 1) {
    const members = roster.map((member, k) =>
      learners.includes(k)
        ? { body: member.body, brain: { ...member.brain, params: theta } }
        : member
    );
    const match = createMatch({
      task,
      roster: members,
      seed: `${job.seed}:${generation}:${e}`,
      options: job.headings
        ? { ...options, goalAngle: (e / episodes) * Math.PI * 2 }
        : options,
      physics,
    });
    const fitness = runMatch(match, steps);
    for (let k = 0; k < learners.length; k += 1) total += fitness[learners[k]];
  }
  return total / (episodes * learners.length);
}
