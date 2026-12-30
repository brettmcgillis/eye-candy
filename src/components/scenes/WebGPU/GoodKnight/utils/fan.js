import { Raycaster, Vector3 } from 'three';

import { mulberry32 } from '@utils/noise2d';

import { swordFrame } from './swordPlacement';

const DEG = Math.PI / 180;

function clear(placed, entry, guard, pommel, tip) {
  return placed.every(
    (other) =>
      entry.distanceToSquared(other.entry) > 0.042 ** 2 &&
      guard.distanceToSquared(other.guard) > 0.14 ** 2 &&
      pommel.distanceToSquared(other.pommel) > 0.135 ** 2 &&
      tip.distanceToSquared(other.tip) > 0.035 ** 2
  );
}

export default function fan(targets, blades, options) {
  const {
    count,
    seed,
    spread,
    width,
    heightMin,
    heightMax,
    side,
    waist,
    pierceMin,
    pierceMax,
  } = options;
  const back = side === 'back';
  const sign = back ? -1 : 1;
  const rand = mulberry32(seed);
  const caster = new Raycaster();
  const placed = [];
  const armour = targets.filter((target) => target.name === 'TorsoMetal');
  for (let i = 0; i < count * 45 && placed.length < count; i += 1) {
    const x = rand() * 2 - 1;
    const y = rand();
    const yaw = (x * 0.86 + rand() * 0.38 - 0.19) * spread * DEG;
    const pitch = (y * 0.97 - 0.41 + rand() * 0.32 - 0.16) * spread * DEG;
    const out = new Vector3(
      Math.sin(yaw) * Math.cos(pitch),
      Math.sin(pitch),
      sign * Math.cos(yaw) * Math.cos(pitch)
    );
    caster.set(
      new Vector3(x * width, heightMin + y * (heightMax - heightMin), sign),
      new Vector3(0, 0, -sign)
    );
    const hit = caster.intersectObjects(armour, false)[0];
    if (hit) {
      const entry = hit.point;
      const variant = Math.floor(rand() * blades.length);
      const blade = blades[variant];
      const depth = (pierceMin + rand() * (pierceMax - pierceMin)) * 0.27;
      const gap = Math.max(0.1, blade.bladeLength - depth);
      const guard = entry.clone().addScaledVector(out, gap);
      const pommel = guard.clone().addScaledVector(out, blade.gripLength);
      const tip = guard.clone().addScaledVector(out, -blade.bladeLength);
      if (clear(placed, entry, guard, pommel, tip)) {
        const roll = (rand() - 0.5) * 2.4;
        placed.push({
          entry,
          guard,
          pommel,
          tip,
          variant,
          gap,
          host: entry.y < waist ? 'hips' : 'chest',
          world: swordFrame(out.negate(), roll, guard),
        });
      }
    }
  }
  return placed;
}
