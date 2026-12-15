// Park-Miller, so the same seed always gives the same sounds.
export function seeded(seed) {
  let state = ((seed * 2654435761) % 2147483646) + 1;
  const next = () => {
    state = (state * 48271) % 2147483647;
    return (state - 1) / 2147483646;
  };
  for (let i = 0; i < 8; i += 1) next();
  return next;
}

export const between = (random, low, high) => low + (high - low) * random();
