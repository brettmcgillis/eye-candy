import { Vector3 } from 'three';
import { MeshBVH } from 'three-mesh-bvh';

const cache = new WeakMap();
const SEARCH = 0.07;
const STEPS = 8;

function boundsFor(geometry) {
  if (!cache.has(geometry)) {
    cache.set(geometry, new MeshBVH(geometry, { indirect: true }));
  }
  return cache.get(geometry);
}

// Finds the middle of an empty socket: the point near `guess`, at its depth,
// farthest from any bone, and that distance. Both are in the space of `skip`'s
// parent. Returns null until the skull has loaded.
export default function socketEye({ skull, skip, guess, coating }) {
  const bones = [];
  skull.updateWorldMatrix(true, true);
  skull.traverse((node) => {
    let inside = false;
    for (let at = node; at; at = at.parent) inside = inside || at === skip;
    if (node.isMesh && !inside) bones.push(node);
  });
  if (!bones.length) return null;

  const frame = skip.parent.matrixWorld;
  const scale = frame.getMaxScaleOnAxis();
  const toBone = bones.map((bone) => ({
    bvh: boundsFor(bone.geometry),
    inverse: bone.matrixWorld.clone().invert(),
    scale: bone.matrixWorld.getMaxScaleOnAxis(),
  }));
  const local = new Vector3();
  const point = new Vector3();
  const target = {};
  let best = { clearance: 0, position: guess };

  for (let i = 0; i <= STEPS; i += 1) {
    for (let j = 0; j <= STEPS; j += 1) {
      const position = [
        guess[0] + (i / STEPS - 0.5) * 2 * SEARCH,
        guess[1] + (j / STEPS - 0.5) * 2 * SEARCH,
        guess[2],
      ];
      point.set(...position).applyMatrix4(frame);
      let clearance = Infinity;
      toBone.forEach((bone) => {
        local.copy(point).applyMatrix4(bone.inverse);
        if (bone.bvh.closestPointToPoint(local, target)) {
          clearance = Math.min(
            clearance,
            (target.distance - coating) * bone.scale
          );
        }
      });
      if (clearance / scale > best.clearance) {
        best = { clearance: clearance / scale, position };
      }
    }
  }
  return best;
}
