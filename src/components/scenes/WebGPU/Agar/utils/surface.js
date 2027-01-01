import {
  color,
  float,
  hash,
  mix,
  modelViewMatrix,
  mx_noise_float as noise,
  normalViewGeometry,
  positionView,
  smoothstep,
  texture,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';

// Four bilinear fetches reconstruct a separable cubic B-spline over 16 texels.
export function cubicField(map, p, size) {
  const cell = p.mul(size).sub(0.5);
  const f = cell.fract();
  const g = f.oneMinus();
  const a = g.pow(3).div(6);
  const b = f.mul(f).mul(f.mul(3).sub(6)).add(4).div(6);
  const d = f.pow(3).div(6);
  const left = a.add(b);
  const right = left.oneMinus();
  const base = cell.floor().add(0.5);
  const lo = base.sub(a.div(left)).div(size);
  const hi = base.add(1).add(d.div(right)).div(size);
  const read = (x,y) => texture(map,vec2(x,y)).level(0);
  return mix(mix(read(lo.x,lo.y),read(hi.x,lo.y),right.x),
    mix(read(lo.x,hi.y),read(hi.x,hi.y),right.x),right.y);
}

export function surfaceNormalView(p, height) {
  const point = modelViewMatrix.mul(vec4(p.sub(0.5).mul(6),height,1)).xyz;
  return point.dFdx().cross(point.dFdy()).normalize();
}

export function sample(sim, p) {
  const mass = sim.macro ? cubicField(sim.mass,p,sim.n) : texture(sim.mass, p).level(0);
  const bed = texture(sim.bed, p).level(0);
  const age = mass.dot(vec4(1));
  const mold = mass.x.add(mass.z);
  const depth = age.mul(0.034).negate().exp().oneMinus();
  const rise = depth
    .sqrt()
    .mul(0.153)
    .add(smoothstep(0, 4, age).mul(0.035));
  const radius = p.distance(vec2(0.5));
  const edge = smoothstep(0.484, 0.5, radius);
  const vein = smoothstep(0.035, 0.65, bed.w);
  const details = sim.surface ? cubicField(sim.surface,p,sim.n) : null;
  const height = details
    ? details.x
    : rise.sub(bed.y.mul(0.088)).add(edge.mul(0.047)).add(vein.mul(0.029));
  const emerged = sim.immersion
    ? smoothstep(0, 0.052, height.sub(texture(sim.immersion, p).level(0).w))
    : float(1);
  return { age, bed, mass, mold, height, vein, radius, edge, details, emerged };
}

export function grain(p, scale) {
  const cell = p.mul(scale).floor();
  return hash(cell.x.add(cell.y.mul(4099)));
}

export function relief(height) {
  const point = positionView.add(normalViewGeometry.mul(height));
  return point.dFdx().cross(point.dFdy()).normalize();
}

export function velvet(p, { age, mass }) {
  const dust = grain(p, 1510);
  const cloud = noise(p.mul(49));
  const band = age.mul(0.24).add(cloud.mul(1.2)).sin().mul(0.5).add(0.5);
  const sage = mix(
    color('#145453'),
    color('#a7b998'),
    band.mul(0.42).add(cloud.mul(0.45)).add(0.06).saturate()
  );
  const coal = mix(
    color('#100e16'),
    color('#524344'),
    band.mul(0.6).add(cloud.mul(0.4)).saturate()
  );
  const center = mix(sage, coal, smoothstep(0, 1, mass.z));
  return mix(
    color('#fff9e7'),
    center,
    smoothstep(6, 18, age.add(dust.mul(5)).add(cloud.mul(6)))
  ).mul(dust.mul(0.64).add(0.68));
}

export function gelColor(p, { bed, edge, radius }, tint) {
  const grainCell = p.mul(118);
  const bubble = grainCell.fract().distance(vec2(0.5));
  const speck = smoothstep(0.932, 1, grain(p, 118)).mul(
    smoothstep(0.026, 0.064, bubble.sub(0.113).abs()).oneMinus()
  );
  const caustic = radius
    .mul(260)
    .sin()
    .mul(0.21)
    .add(0.79)
    .mul(smoothstep(0.43, 0.49, radius));
  const thickness = float(1).sub(bed.y.mul(0.44)).add(edge.mul(0.68));
  const transmission = tint.max(vec3(0.001)).log().mul(thickness).exp();
  const glow = p.distance(vec2(0.24, 0.71)).oneMinus().mul(1.2).add(0.12);
  return transmission
    .mul(glow.add(caustic.mul(0.37)))
    .add(speck.mul(0.44))
    .add(
      bed.x
        .sub(0.95)
        .max(0)
        .mul(vec3(0.28, 0.17, 0.04))
    );
}
