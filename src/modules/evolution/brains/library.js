const records = import.meta.glob('./*.json', {
  eager: true,
  import: 'default',
});

export const BRAIN_LIBRARY = Object.fromEntries(
  Object.values(records).map((record) => [record.name, record])
);

const sameGenome = (a, b) => JSON.stringify(a) === JSON.stringify(b);

export function findBrain({ task, kind, genome }) {
  const all = Object.values(BRAIN_LIBRARY).filter((r) => r.brain.kind === kind);
  const forTask = all.filter((r) => r.task === task);
  const exact = forTask.find((r) => sameGenome(r.genome, genome));
  if (exact) return exact;
  if (kind !== 'muscle') return null;
  const samePlan = forTask.find((r) => r.genome.plan === genome.plan);
  return samePlan ?? forTask[0] ?? all.find((r) => r.task === 'reach') ?? null;
}
