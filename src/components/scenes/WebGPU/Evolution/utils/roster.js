import { bodyFor, createBrain, createRng, findBrain } from '@modules/evolution';

export function genomeOf(config) {
  return {
    plan: config.plan,
    size: config.bodySize,
    width: config.bodyWidth,
    height: config.bodyHeight,
    length: config.bodyLength,
    legLength: config.legLength,
    legThickness: config.legThickness,
    splay: config.legSplay,
    segments: config.segments,
    cell: config.cell,
    muscleDensity: config.muscleDensity,
    stiffness: config.softness,
    seed: config.bodySeed,
  };
}

const plainBrain = (brain) => ({ ...brain, params: Array.from(brain.params) });

export function resolveBrain(config, task, genome) {
  if (config.brainSource === 'trained') {
    const record = findBrain({ task, kind: config.brainKind, genome });
    if (record) return { brain: record.brain, label: record.name };
  }
  const brain = createBrain({
    kind: config.brainKind,
    body: bodyFor(genome),
    rng: createRng(`${config.bodySeed}:${config.brainKind}`),
  });
  return { brain: plainBrain(brain), label: 'untrained' };
}

export function simSpec(config, liveBrain) {
  const genome = genomeOf(config);
  const soccer = config.mode === 'soccer';
  const task = soccer ? 'soccer' : 'reach';
  let count = config.mode === 'solo' ? 1 : config.crowd;
  if (soccer) count = config.teamSize * 2;
  const resolved = liveBrain
    ? { brain: plainBrain(liveBrain), label: 'evolving' }
    : resolveBrain(config, task, genome);
  return {
    task,
    brainLabel: resolved.label,
    roster: Array.from({ length: count }, () => ({
      genome,
      brain: resolved.brain,
    })),
    options: soccer
      ? { teamSize: config.teamSize }
      : { sharedGoal: config.mode === 'herd', spacing: 3.2 },
    seed: config.matchSeed,
    physics: {
      kMuscle: config.muscleStrength,
      kFriction: config.friction,
      g: config.gravity,
    },
  };
}
