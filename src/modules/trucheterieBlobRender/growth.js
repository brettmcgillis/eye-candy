import { max, select, smoothstep } from 'three/tsl';

export const revealDepth = (family) =>
  family.lane.div(max(family.lanes.sub(1), 1));

export function growthMask(
  family,
  growthU,
  delay,
  depth = revealDepth(family)
) {
  const local = growthU.sub(delay.mul(0.6)).div(0.4).clamp(0, 1.5);
  const threshold = depth.mul(0.55).add(family.sweep.mul(0.45));
  return smoothstep(threshold.sub(0.03), threshold.add(0.03), local);
}

// Past 1 so the front clears the mask's falloff at full growth.
const FULLY_GROWN = 1.12;

// The growth dial for a field with no lane flow: its rings draw outward on the
// same clock and recede for the exit.
export const ringGrowth = ({ exitU, growU }) =>
  select(exitU.greaterThan(0), exitU.oneMinus(), growU).mul(FULLY_GROWN);
