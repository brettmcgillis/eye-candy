export const CHORD = [0.96043387, 1.3582586];

export const riseCount = (length) => 2 * length + 1;

export const rayCount = (N, length) =>
  (N / length) * riseCount(length) * (N + 1);

export function joinWeight(length, rise, bend, tent) {
  if (Math.abs(rise) > length || (rise - bend) % 2 !== 0) return 0;
  const tented = tent && Math.abs(rise) >= 2 && Math.abs(rise) <= length - 2;
  const k = Math.abs(bend);
  if (k === 0) return tented ? 0.75 : 1;
  if (k === 1) return 0.5;
  return k === 2 && tented ? 0.125 : 0;
}

export function coneTable(N, tent, samples = 2 ** 20) {
  const crofton = new Float64Array(2 * N + 1);
  for (let i = 0; i < samples; i += 1) {
    const slope = Math.tan(((i + 0.5) * Math.PI) / (2 * samples) - Math.PI / 4);
    const u = N * (slope + 1);
    const k = Math.floor(u);
    const weight =
      Math.PI /
      (2 * samples) /
      (CHORD[0] + (CHORD[1] - CHORD[0]) * Math.abs(slope));
    crofton[k] += weight * (k + 1 - u);
    crofton[k + 1] += weight * (u - k);
  }

  const levels = new Map([[N, crofton]]);
  for (let length = N; length > 1; length /= 2) {
    const parent = levels.get(length);
    const child = new Float64Array(riseCount(length / 2));
    for (let a = -length / 2; a <= length / 2; a += 1) {
      for (let bend = -2; bend <= 2; bend += 1) {
        child[a + length / 2] +=
          joinWeight(length, 2 * a + bend, bend, tent) *
          (parent[2 * a + bend + length] ?? 0);
      }
    }
    levels.set(length / 2, child);
  }

  const table = [];
  for (let length = 1; length <= N; length *= 2) {
    table.push(...[...levels.get(length)].map((k) => 2 * k));
  }
  return new Float32Array(table);
}
