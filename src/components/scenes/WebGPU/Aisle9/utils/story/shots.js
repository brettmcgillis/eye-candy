import * as THREE from 'three';

import { PRESETS } from '../../presets/presets';
import { isOutdoor } from './steps';

export const WORLD_SCALE = 320;

// Each store model is anchored with its CenterStoreRef at the world origin.
const ANCHORS = { indoor: [-1, 1.5, 0], outdoor: [-5.8, 2, -8] };

export const getAnchor = (look) =>
  ANCHORS[isOutdoor(look) ? 'outdoor' : 'indoor'];

export function toWorld(target, [x, y, z], [ax, ay, az]) {
  return target.set(x - ax, y - ay, z - az).multiplyScalar(WORLD_SCALE);
}

const EASE = {
  in: (t) => t * t * t,
  inOut: (t) => t * t * (3 - 2 * t),
  linear: (t) => t,
  out: (t) => 1 - (1 - t) ** 3,
};

const curves = new WeakMap();

function getCurve(path) {
  if (!curves.has(path)) {
    curves.set(
      path,
      new THREE.CatmullRomCurve3(
        path.map((point) => new THREE.Vector3(...point)),
        false,
        'centripetal'
      )
    );
  }
  return curves.get(path);
}

const isTall = (aspect) => aspect < 1;

// The security cams that stay outdoors are the presets' own fixed shots,
// which are already in world units.
function fixedShot(look, aspect, out) {
  const { cameraFixed, fixedCameraShot } = PRESETS[look];
  const frame =
    cameraFixed.shots[fixedCameraShot][isTall(aspect) ? 'mobile' : 'desktop'];
  out.position.fromArray(frame.position);
  out.target.fromArray(frame.target);
  return frame.fov;
}

const lerp3 = (a, b, t) => a.map((value, i) => value + (b[i] - value) * t);

function addSway(vector, amount, seconds) {
  const target = vector;
  target.x += Math.sin(seconds * 0.5) * amount * WORLD_SCALE;
}

// Writes the camera for a moment at `t` (0–1 through it) and `seconds` in,
// and returns its field of view.
export function sampleShot({ look, shot }, t, seconds, aspect, out) {
  if (!shot) return fixedShot(look, aspect, out);
  const anchor = getAnchor(look);
  const eased = EASE[shot.ease ?? 'inOut'](t);
  if (shot.path) {
    getCurve(shot.path).getPointAt(eased, out.position);
    toWorld(out.position, out.position.toArray(), anchor);
    toWorld(out.target, shot.target, anchor);
  } else {
    const [position, target] = shot.from;
    const [endPosition, endTarget] = shot.to ?? shot.from;
    toWorld(out.position, lerp3(position, endPosition, eased), anchor);
    toWorld(out.target, lerp3(target, endTarget, eased), anchor);
  }
  if (shot.sway) {
    addSway(out.target, shot.sway, seconds);
  }
  return shot.fov[isTall(aspect) ? 1 : 0];
}

export function addShake(vector, amount, seconds) {
  const reach = amount * WORLD_SCALE;
  const target = vector;
  target.x += (Math.sin(seconds * 31) + Math.sin(seconds * 47.3)) * reach * 0.5;
  target.y += (Math.sin(seconds * 37.1) + Math.sin(seconds * 53)) * reach * 0.5;
}
