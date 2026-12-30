import { useMemo } from 'react';

import { bodyFor, createBrain, createRng, findBrain } from '@modules/evolution';

import { genomeOf, simSpec } from '../utils/roster';

const GENOME_KEYS = [
  'plan',
  'bodySize',
  'bodyWidth',
  'bodyHeight',
  'bodyLength',
  'legLength',
  'legThickness',
  'legSplay',
  'segments',
  'cell',
  'muscleDensity',
  'softness',
  'bodySeed',
];

export default function useScenario(config) {
  const genomeKey = GENOME_KEYS.map((key) => config[key]).join('|');
  const genome = useMemo(() => genomeOf(config), [genomeKey]);
  const evolving = config.mode === 'evolve';

  const seedBrain = useMemo(() => {
    if (!evolving) return null;
    if (config.evolveFrom === 'trained') {
      const record = findBrain({
        task: 'reach',
        kind: config.brainKind,
        genome,
      });
      if (record)
        return {
          ...record.brain,
          params: Float64Array.from(record.brain.params),
        };
    }
    return createBrain({
      kind: config.brainKind,
      body: bodyFor(genome),
      rng: createRng(`${config.matchSeed}:${config.brainKind}`),
    });
  }, [evolving, config.evolveFrom, config.brainKind, config.matchSeed, genome]);

  const spec = useMemo(
    () =>
      simSpec(
        { ...config, mode: evolving ? 'scatter' : config.mode },
        seedBrain
      ),
    [
      genome,
      seedBrain,
      evolving,
      config.mode,
      config.crowd,
      config.teamSize,
      config.matchSeed,
      config.brainKind,
      config.brainSource,
    ]
  );

  const physics = useMemo(
    () => ({
      kMuscle: config.muscleStrength,
      kFriction: config.friction,
      g: config.gravity,
    }),
    [config.muscleStrength, config.friction, config.gravity]
  );

  const evolveSettings = useMemo(
    () => ({
      pairs: config.evolvePairs,
      sigma: config.evolveSigma,
      rate: config.evolveRate,
      steps: config.evolveSteps,
      workers: config.evolveWorkers,
    }),
    [
      config.evolvePairs,
      config.evolveSigma,
      config.evolveRate,
      config.evolveSteps,
      config.evolveWorkers,
    ]
  );

  return { evolveSettings, evolving, genome, physics, seedBrain, spec };
}
