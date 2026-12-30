import { DEFAULT_GENOME } from '../body/buildBody.mjs';

const GENOMES = {
  blob: { ...DEFAULT_GENOME, plan: 'blob' },
  biped: {
    ...DEFAULT_GENOME,
    plan: 'biped',
    width: 1.6,
    height: 2.1,
    length: 1.4,
  },
  quadruped: { ...DEFAULT_GENOME, plan: 'quadruped' },
  hexapod: { ...DEFAULT_GENOME, plan: 'hexapod', length: 2.6 },
  worm: {
    ...DEFAULT_GENOME,
    plan: 'worm',
    width: 1.1,
    height: 1.1,
    length: 3.4,
  },
  tripod: { ...DEFAULT_GENOME, plan: 'tripod' },
};

export const STARTER_GENOMES = GENOMES;

const brain = (kind) => ({
  kind,
  hidden: kind === 'muscle' ? 16 : 32,
  minA: 0.5,
  maxAbsDa: 0.3,
});

export function makeRecipe({ task, plan = 'blob', kind = 'muscle', genome }) {
  const g = genome ?? GENOMES[plan] ?? GENOMES.blob;
  const member = { genome: g, brain: brain(kind) };
  if (task === 'soccer') {
    return {
      name: `soccer-${plan}-${kind}`,
      job: {
        task: 'soccer',
        roster: [member, member, member, member],
        learners: [0, 1],
        selfPlay: { opponents: [2, 3], every: 5 },
        options: { teamSize: 2 },
        steps: 360,
        episodes: 1,
        seed: 'soccer',
      },
      es: { pairs: 24, sigma: 0.03, learningRate: 0.02 },
      from: `reach-${plan}-${kind}`,
    };
  }
  return {
    name: `reach-${plan}-${kind}`,
    job: {
      task: 'reach',
      roster: [member],
      learners: [0],
      options: {},
      headings: true,
      steps: 200,
      episodes: 4,
      seed: 'reach',
    },
    es: { pairs: 32, sigma: 0.08, learningRate: 0.05 },
    from: null,
  };
}
