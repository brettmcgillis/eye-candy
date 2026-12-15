import * as THREE from 'three';

import { cue } from '../../hooks/useStoryAudio';
import { WORLD_SCALE, toWorld } from './shots';

const GAP = 2.5;
const HEARD = 18;
const NEAR = 4;
const STRENGTH = { dodge: 0.6, flee: 0.9, go: 0.45, start: 0.5 };

// Turns the pack's reasons to squeak into a few quiet cues: one at a time,
// further apart the further the rats are from the camera, and none from rats
// nobody could be near. Set `eye` to the camera before the pack advances, and
// give `hear` to the pack.
export default function createVoice(pack, anchor, groundAt) {
  const eye = new THREE.Vector3();
  const spot = new THREE.Vector3();
  let next = 0;
  const hear = (rat, kind) => {
    const now = pack.now();
    if (now < next) return;
    const y = (rat.floor ?? groundAt(rat.x, rat.z)) + 0.05;
    toWorld(spot, [rat.x, y, rat.z], anchor);
    const away = eye.distanceTo(spot) / WORLD_SCALE;
    if (away > HEARD) return;
    next = now + GAP * (1 + THREE.MathUtils.clamp((away - NEAR) / 10, 0, 1));
    cue('squeak', {
      position: spot.toArray(),
      strength: STRENGTH[kind] * (0.8 + rat.voice() * 0.2),
    });
  };
  return { eye, hear };
}
