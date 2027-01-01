/* eslint-disable camelcase */
import {
  attribute,
  clamp,
  float,
  mix,
  mx_fractal_noise_float,
  mx_noise_float,
  normalLocal,
  positionLocal,
  smoothstep,
  uniform,
  vec3,
} from 'three/tsl';
import * as THREE from 'three/webgpu';

import { bumpNormal } from './trayMaterial';

export function createBoneUniforms() {
  return {
    ivoryColor: uniform(new THREE.Color('#f1eadb')),
    agedColor: uniform(new THREE.Color('#cbb793')),
    creviceColor: uniform(new THREE.Color('#271e16')),
    boneAge: uniform(0.38),
    boneGrease: uniform(0.24),
    bonePorosity: uniform(0.62),
  };
}

// Museum-grade pale sun-bleached ivory cortical bone TSL shader:
// - Per-instance `aBoneMeta` (age, grime, seed) so adjacent stacked bones
//   naturally vary in chalkiness and warmth
// - Subtle osteon striation & porous trabecular micro-texture
// - Deep charcoal-umber occlusion inside eye sockets & underside crevices
// - Clean matte chalky bone response with tunable marrow grease sheen
export function createBoneMaterial(u) {
  const meta = attribute('aBoneMeta', 'vec4');
  const instAge = meta.x;
  const instGrime = meta.y;
  const instSeed = meta.z;

  const p = positionLocal.add(
    vec3(instSeed.mul(17.3), instSeed.mul(31.7), instSeed.mul(11.9))
  );
  const n = normalLocal;

  const mottle = mx_fractal_noise_float(p.mul(4.2), 3).mul(0.5).add(0.5);
  const striation = mx_noise_float(
    vec3(p.x.mul(18), p.y.mul(5.5), p.z.mul(18))
  );
  const pores = smoothstep(0.48, 0.86, mx_noise_float(p.mul(34))).mul(
    u.bonePorosity
  );

  // Underside & cavity occlusion keeps tightly packed bone layers crisp & readable.
  const under = smoothstep(0.28, -0.65, n.y);
  const ageFactor = clamp(
    u.boneAge.mul(0.62).add(instAge.mul(0.36)).mul(mottle.mul(0.45).add(0.62)),
    0,
    1
  );
  const grimeFactor = clamp(
    under
      .mul(0.46)
      .add(pores.mul(0.32))
      .add(instGrime.mul(0.24))
      .mul(u.boneAge.mul(0.48).add(0.36)),
    0,
    1
  );

  let col = mix(u.ivoryColor, u.agedColor, ageFactor);
  col = mix(col, u.creviceColor, grimeFactor.mul(0.58));
  col = col.mul(float(1.0).add(striation.mul(0.045)));

  const greasePatch = smoothstep(0.24, 0.74, mottle).mul(u.boneGrease);
  const rough = clamp(
    float(0.64)
      .add(pores.mul(0.2))
      .add(striation.mul(0.04))
      .sub(greasePatch.mul(0.32)),
    0.2,
    0.92
  );

  // Smooth low-frequency organic bone surface bump (firefly-free).
  const height = mottle.mul(0.0022).add(striation.mul(0.0012));

  const material = new THREE.MeshPhysicalNodeMaterial({
    envMapIntensity: 0.95,
  });
  material.colorNode = col;
  material.roughnessNode = rough;
  material.metalnessNode = float(0.01);
  material.clearcoatNode = clamp(greasePatch.mul(0.75), 0, 0.85);
  material.clearcoatRoughnessNode = float(0.2);
  material.normalNode = bumpNormal(height);
  return material;
}

// Pearlescent wet tooth-enamel TSL shader for real human molars & dental arcades.
export function createEnamelMaterial(u) {
  const meta = attribute('aBoneMeta', 'vec4');
  const instAge = meta.x;
  const instSeed = meta.z;

  const p = positionLocal;
  const crown = smoothstep(0.12, 0.44, p.y);
  const micro = mx_noise_float(
    p.mul(18).add(vec3(instSeed.mul(13.1), 0, instSeed.mul(7.7)))
  );

  const enamelCol = mix(
    vec3(0.97, 0.95, 0.91),
    vec3(0.89, 0.84, 0.73),
    clamp(u.boneAge.mul(0.38).add(instAge.mul(0.25)), 0, 1)
  );
  const rootCol = mix(u.agedColor, u.creviceColor, float(0.24));

  let col = mix(rootCol, enamelCol, crown);
  col = col.mul(float(1.0).add(micro.mul(0.02)));

  const material = new THREE.MeshPhysicalNodeMaterial({
    envMapIntensity: 1.15,
  });
  material.colorNode = col;
  material.roughnessNode = mix(float(0.5), float(0.14), crown);
  material.metalnessNode = float(0.0);
  material.clearcoatNode = mix(float(0.3), float(0.95), crown);
  material.clearcoatRoughnessNode = float(0.07);
  material.normalNode = bumpNormal(micro.mul(0.001));
  return material;
}
