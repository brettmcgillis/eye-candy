function wall(energy, grad, o, value, limit, k, sign) {
  const pen = sign * (value - limit);
  if (pen <= 0) return energy;
  if (grad) grad[o] += 2 * k * pen * sign;
  return energy + k * pen * pen;
}

export default function accumulateArena(arena, island, x, grad) {
  if (!arena) return 0;
  const { n, pos0 } = island;
  const { halfX, halfZ, goalHalfWidth, goalHeight, goalDepth, kWall } = arena;
  let energy = 0;
  for (let i = 0; i < n; i += 1) {
    const o = i * 3;
    const inMouth =
      goalHalfWidth > 0 &&
      Math.abs(pos0[o + 2]) < goalHalfWidth &&
      pos0[o + 1] < goalHeight &&
      Math.abs(pos0[o]) > halfX - goalHalfWidth;
    if (inMouth) {
      const limitX = halfX + goalDepth;
      energy = wall(energy, grad, o, x[o], limitX, kWall, 1);
      energy = wall(energy, grad, o, x[o], -limitX, kWall, -1);
      if (Math.abs(x[o]) > halfX) {
        energy = wall(energy, grad, o + 2, x[o + 2], goalHalfWidth, kWall, 1);
        energy = wall(energy, grad, o + 2, x[o + 2], -goalHalfWidth, kWall, -1);
        energy = wall(energy, grad, o + 1, x[o + 1], goalHeight, kWall, 1);
      }
    } else {
      energy = wall(energy, grad, o, x[o], halfX, kWall, 1);
      energy = wall(energy, grad, o, x[o], -halfX, kWall, -1);
    }
    energy = wall(energy, grad, o + 2, x[o + 2], halfZ, kWall, 1);
    energy = wall(energy, grad, o + 2, x[o + 2], -halfZ, kWall, -1);
  }
  return energy;
}
