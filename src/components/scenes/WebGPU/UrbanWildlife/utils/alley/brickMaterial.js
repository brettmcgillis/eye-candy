/* eslint-disable camelcase */
import { Color, Vector2 } from 'three';
import {
  clamp,
  float,
  mix,
  mx_noise_float,
  normalMap,
  oneMinus,
  smoothstep,
  step,
  texture,
  uniform,
  uv,
  vec3,
} from 'three/tsl';
import * as THREE from 'three/webgpu';

export const BRICK_TILE = 1.4;

export function createBrickUniforms() {
  return {
    size: uniform(new Vector2(10, 6)),
    tile: uniform(BRICK_TILE),
    tint: uniform(new Color()),
    grime: uniform(0.5),
    wetness: uniform(0.5),
    seed: uniform(0),
    graffitiCenter: uniform(new Vector2(0, 1.6)),
    graffitiSize: uniform(new Vector2(3, 1.5)),
    graffitiOpacity: uniform(0),
  };
}

export function createBrickMaterial(u, graffitiMap, maps) {
  const m = new THREE.MeshStandardNodeMaterial();
  const p = uv().mul(u.size).toVar();
  const t = p.div(u.tile).add(u.seed.mul(0.37)).toVar();

  const albedo = texture(maps.diff, t).rgb;
  const rough = texture(maps.rough, t).r;
  const height = texture(maps.disp, t).r;
  const brickMask = smoothstep(0.28, 0.42, height).toVar();

  const broad = mx_noise_float(vec3(p.mul(0.45), u.seed));
  const streak = mx_noise_float(vec3(p.x.mul(2.4), p.y.mul(0.12), 3.1));
  const fine = mx_noise_float(vec3(p.mul(9), 5.3));
  const base = smoothstep(1.4, 0, p.y);
  const grime = clamp(base.mul(0.8).add(broad.mul(0.35)).add(0.15), 0, 1).mul(
    u.grime
  );
  const wet = clamp(
    smoothstep(0.15, 0.6, streak).add(smoothstep(0.7, 0, p.y)),
    0,
    1
  )
    .mul(u.wetness)
    .toVar();

  const wall = albedo
    .mul(u.tint)
    .mul(float(0.85).add(broad.mul(0.3)))
    .mul(oneMinus(grime.mul(0.65)))
    .mul(oneMinus(wet.mul(0.35)));

  const gUV = p
    .sub(u.graffitiCenter.sub(u.graffitiSize.mul(0.5)))
    .div(u.graffitiSize);
  const inside = step(0, gUV.x)
    .mul(step(gUV.x, 1))
    .mul(step(0, gUV.y))
    .mul(step(gUV.y, 1));
  const paint = texture(graffitiMap, clamp(gUV, 0.001, 0.999));
  const paintAlpha = paint.a
    .mul(inside)
    .mul(mix(0.75, 1, brickMask))
    .mul(float(0.82).add(fine.mul(0.18)))
    .mul(u.graffitiOpacity)
    .toVar();

  m.colorNode = mix(wall, paint.rgb.mul(oneMinus(grime.mul(0.3))), paintAlpha);
  m.roughnessNode = mix(mix(rough, rough.mul(0.35), wet), 0.6, paintAlpha);
  m.metalnessNode = float(0);
  m.normalNode = normalMap(texture(maps.nor, t), float(1.4));
  m.userData.graffitiNode = paint;
  return m;
}
