const MARGIN = 1.6;

const cellKey = (x, y, z) =>
  ((x + 4096) * 8192 + (y + 4096)) * 8192 + (z + 4096);

function ensureCapacity(world, pairs) {
  if (world.contactPairs.length >= pairs * 2) return;
  const next = new Int32Array(
    Math.max(pairs * 2, world.contactPairs.length * 2)
  );
  next.set(world.contactPairs);
  world.contactPairs = next;
}

export function gatherContacts(world) {
  const { n, pos0, radius, bodyOf, bodyCount } = world;
  world.contactCount = 0;
  if (bodyCount < 2 || world.kContact <= 0) return;
  let maxR = 0;
  for (let i = 0; i < n; i += 1) maxR = Math.max(maxR, radius[i]);
  const cell = maxR * 2 * MARGIN;
  const inv = 1 / cell;
  const buckets = new Map();
  for (let i = 0; i < n; i += 1) {
    const key = cellKey(
      Math.floor(pos0[i * 3] * inv),
      Math.floor(pos0[i * 3 + 1] * inv),
      Math.floor(pos0[i * 3 + 2] * inv)
    );
    const list = buckets.get(key);
    if (list) list.push(i);
    else buckets.set(key, [i]);
  }
  let count = 0;
  for (let i = 0; i < n; i += 1) {
    const cx = Math.floor(pos0[i * 3] * inv);
    const cy = Math.floor(pos0[i * 3 + 1] * inv);
    const cz = Math.floor(pos0[i * 3 + 2] * inv);
    for (let dx = -1; dx <= 1; dx += 1) {
      for (let dy = -1; dy <= 1; dy += 1) {
        for (let dz = -1; dz <= 1; dz += 1) {
          const list = buckets.get(cellKey(cx + dx, cy + dy, cz + dz));
          if (list) {
            for (let k = 0; k < list.length; k += 1) {
              const j = list[k];
              if (j > i && bodyOf[j] !== bodyOf[i]) {
                const ex = pos0[j * 3] - pos0[i * 3];
                const ey = pos0[j * 3 + 1] - pos0[i * 3 + 1];
                const ez = pos0[j * 3 + 2] - pos0[i * 3 + 2];
                const reach = (radius[i] + radius[j]) * MARGIN;
                if (ex * ex + ey * ey + ez * ez < reach * reach) {
                  ensureCapacity(world, count + 1);
                  world.contactPairs[count * 2] = i;
                  world.contactPairs[count * 2 + 1] = j;
                  count += 1;
                }
              }
            }
          }
        }
      }
    }
  }
  world.contactCount = count;
}

export function accumulateContacts(world, island, x, grad) {
  const { pairs, pairCount, radius } = island;
  const { kContact } = world;
  let energy = 0;
  for (let p = 0; p < pairCount; p += 1) {
    const i = pairs[p * 2];
    const j = pairs[p * 2 + 1];
    const ex = x[j * 3] - x[i * 3];
    const ey = x[j * 3 + 1] - x[i * 3 + 1];
    const ez = x[j * 3 + 2] - x[i * 3 + 2];
    const d = Math.sqrt(ex * ex + ey * ey + ez * ez + 1e-9);
    const pen = radius[i] + radius[j] - d;
    if (pen > 0) {
      energy += kContact * pen * pen;
      if (grad) {
        const s = (-2 * kContact * pen) / d;
        grad[j * 3] += s * ex;
        grad[j * 3 + 1] += s * ey;
        grad[j * 3 + 2] += s * ez;
        grad[i * 3] -= s * ex;
        grad[i * 3 + 1] -= s * ey;
        grad[i * 3 + 2] -= s * ez;
      }
    }
  }
  return energy;
}
