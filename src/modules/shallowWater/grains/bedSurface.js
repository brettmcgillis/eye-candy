import {
  mix,
  positionGeometry,
  smoothstep,
  storage,
  textureLoad,
  varying,
  vec2,
  vec3,
} from 'three/tsl';
import * as THREE from 'three/webgpu';

import { polygonAt } from '@utils/regularPolygonNodes';

export default function createBedSurface(solver, uniforms, worldSize) {
  const { field, res, shape } = solver;
  const segments = Math.ceil(res / 2);
  const geometry = new THREE.PlaneGeometry(
    worldSize,
    worldSize,
    segments,
    segments
  );
  const material = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide });
  const bed = storage(field.value, 'vec4', res * res).toReadOnly();

  // Collapse excess vertices onto the grain outline, clear of the solver's raised rim.
  const point = positionGeometry.xy;
  const radius = shape.apothem.sub(shape.inset);
  const extent = polygonAt(point, shape).distance.add(shape.apothem);
  const xz = point.mul(radius.div(extent.max(radius))).toVar();
  const cell = xz
    .mul(vec2(1, -1))
    .div(worldSize)
    .add(0.5)
    .mul(res - 1)
    .round()
    .toVar();
  const sample = bed.element(cell.y.mul(res).add(cell.x).toUint());
  const depth = textureLoad(solver.heightTexture, cell).x.toVar();
  const foam = textureLoad(solver.foamTexture, cell).x;
  const burial = uniforms.rockDepth.add(uniforms.rockJag.mul(0.5));
  material.positionNode = vec3(xz.x, sample.x.add(depth).sub(burial), xz.y);

  const clarity = depth.mul(uniforms.absorption).negate().exp();
  const water = mix(uniforms.deepColor, uniforms.shallowColor, clarity);
  const surf = mix(water, uniforms.foamOldColor, foam);
  const wet = smoothstep(0, uniforms.wetDepth, depth);
  material.colorNode = varying(mix(uniforms.rockWetColor, surf, wet));

  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.raycast = () => {};
  return mesh;
}
