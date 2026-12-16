/* eslint-disable camelcase */
import { Color, Vector2 } from 'three';
import {
  Fn,
  abs,
  clamp,
  float,
  floor,
  fract,
  hash,
  min,
  mix,
  mx_noise_float,
  normalView,
  oneMinus,
  positionView,
  smoothstep,
  step,
  texture,
  uniform,
  uv,
  vec2,
  vec3,
} from 'three/tsl';
import * as THREE from 'three/webgpu';

const perturbNormal = Fn(([height, strength]) => {
  const dHdxy = vec2(height.dFdx(), height.dFdy()).mul(strength);
  const sigmaX = positionView.dFdx().normalize();
  const sigmaY = positionView.dFdy().normalize();
  const r1 = sigmaY.cross(normalView);
  const r2 = normalView.cross(sigmaX);
  const det = sigmaX.dot(r1);
  const grad = det.sign().mul(dHdxy.x.mul(r1).add(dHdxy.y.mul(r2)));
  return abs(det).mul(normalView).sub(grad).normalize();
});

export function createBrickUniforms() {
  return {
    size: uniform(new Vector2(10, 6)),
    brick: uniform(new Vector2(0.24, 0.075)),
    mortar: uniform(0.012),
    brickColor: uniform(new Color()),
    brickColor2: uniform(new Color()),
    mortarColor: uniform(new Color()),
    grime: uniform(0.5),
    wetness: uniform(0.5),
    bump: uniform(1),
    seed: uniform(0),
    graffitiCenter: uniform(new Vector2(0, 1.6)),
    graffitiSize: uniform(new Vector2(3, 1.5)),
    graffitiOpacity: uniform(0),
  };
}

export function createBrickMaterial(u, graffitiMap) {
  const m = new THREE.MeshStandardNodeMaterial();
  const p = uv().mul(u.size).toVar();

  const cellP = p.div(u.brick);
  const row = floor(cellP.y);
  const shifted = vec2(cellP.x.add(row.mod(2).mul(0.5)), cellP.y);
  const cell = floor(shifted).add(1000);
  const f = fract(shifted);
  const edge = min(
    min(f.x, oneMinus(f.x)).mul(u.brick.x),
    min(f.y, oneMinus(f.y)).mul(u.brick.y)
  );
  const half = u.mortar.mul(0.5);
  const brickMask = smoothstep(half, half.add(0.006), edge).toVar();

  const id = cell.x.add(cell.y.mul(4096)).add(u.seed.mul(7919));
  const h1 = hash(id);
  const h2 = hash(id.add(0.5));
  const brickCol = mix(u.brickColor, u.brickColor2, h1).mul(
    float(0.72).add(h2.mul(0.5))
  );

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

  const wall = mix(u.mortarColor, brickCol, brickMask)
    .mul(oneMinus(grime.mul(0.65)))
    .mul(oneMinus(wet.mul(0.3)))
    .mul(float(0.92).add(fine.mul(0.08)));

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
    .mul(mix(0.8, 1, brickMask))
    .mul(float(0.82).add(fine.mul(0.18)))
    .mul(u.graffitiOpacity)
    .toVar();

  m.colorNode = mix(wall, paint.rgb.mul(oneMinus(grime.mul(0.3))), paintAlpha);
  m.roughnessNode = mix(mix(0.93, 0.32, wet), 0.6, paintAlpha);
  m.metalnessNode = float(0);
  m.normalNode = perturbNormal(
    brickMask.mul(0.004).add(fine.mul(0.0008)),
    u.bump.mul(120)
  );
  m.userData.graffitiNode = paint;
  return m;
}
