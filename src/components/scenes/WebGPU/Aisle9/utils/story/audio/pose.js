import * as THREE from 'three';

import { WORLD_SCALE } from '../shots';

const here = new THREE.Vector3();
const quaternion = new THREE.Quaternion();
const forward = new THREE.Vector3();
const up = new THREE.Vector3();

// Where the camera hears from, in metres, and which way it faces and tilts.
export default function listenerPose(camera) {
  camera.updateWorldMatrix(true, false);
  camera.getWorldPosition(here).divideScalar(WORLD_SCALE);
  camera.getWorldQuaternion(quaternion);
  forward.set(0, 0, -1).applyQuaternion(quaternion);
  up.set(0, 1, 0).applyQuaternion(quaternion);
  return {
    forward: forward.toArray(),
    position: here.toArray(),
    up: up.toArray(),
  };
}
