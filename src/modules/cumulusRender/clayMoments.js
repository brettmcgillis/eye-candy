import { PERFORMANCE, ramp } from '@modules/cumulus';

const POSES_PER_SECOND = 12;

const MOMENTS = {
  'cloud rain': { key: 'clayCloudRain', seconds: 6 },
  eyeballs: { key: 'clayEyes', seconds: 6 },
  'halo rebuild': { key: 'clayHaloRebuild', seconds: 6 },
  thumbprint: { key: 'clayThumbprint', seconds: 4 },
};

export { ramp };

export const posed = (time) =>
  Math.floor(time * POSES_PER_SECOND + 1e-6) / POSES_PER_SECOND;

export const isPerforming = (controls) =>
  Boolean(controls.claymation && controls.clayPerformance);

// Seconds into the performance, held on twos, or null when it is toggled off.
export function performanceTime(controls, clock) {
  if (!isPerforming(controls)) return null;
  const since = clock.elapsedTime - (controls.performanceStart ?? 0);
  return posed(Math.max(0, since)) % PERFORMANCE.length;
}

// Seconds into a moment's loop, held on twos, or null when it is toggled off.
export function momentTime(controls, name, clock) {
  const { key, seconds } = MOMENTS[name];
  if (!controls.claymation || !controls[key]) return null;
  return posed(clock.elapsedTime) % seconds;
}
