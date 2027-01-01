import {
  cameraPosition,
  color,
  float,
  mix,
  mx_noise_float as noise,
  positionWorld,
  refract,
  smoothstep,
  texture,
  vec2,
  vec3,
} from 'three/tsl';

import { grain } from './surface';

export function occlusion(sim, p, height) {
  const elevation = (x, y) =>
    texture(sim.surface, p.add(vec2(x, y)))
      .level(0)
      .x.sub(height);
  const shadow = float(0)
    .add(elevation(-0.012, -0.008).sub(0.028).mul(8).saturate())
    .add(elevation(-0.028, -0.02).sub(0.07).mul(5).saturate())
    .add(elevation(-0.056, -0.039).sub(0.15).mul(4).saturate());
  const cavity = elevation(0.008, 0)
    .add(elevation(-0.008, 0))
    .add(elevation(0, 0.008))
    .add(elevation(0, -0.008))
    .mul(3)
    .saturate();
  return shadow.mul(-0.54).sub(cavity.mul(0.85)).exp();
}

function inclusions(at, scale) {
  const tile = at.mul(scale);
  const seed = grain(at, scale);
  const d = tile
    .fract()
    .sub(vec2(seed.mul(71).fract(), seed.mul(153).fract()).mul(0.55).add(0.22));
  const radius = d.length();
  const ring = smoothstep(0.012, 0.054, radius.sub(0.126).abs()).oneMinus();
  const glint = smoothstep(
    0.024,
    0.07,
    d.sub(vec2(-0.04, 0.064)).length()
  ).oneMinus();
  return ring
    .mul(0.32)
    .add(glint.mul(1.9))
    .mul(smoothstep(0.89, 0.97, seed));
}

export function jelly(sim, p, s) {
  const { bed, edge, radius } = s;
  const incident = positionWorld.sub(cameraPosition).normalize();
  const normal = vec3(
    bed.y.dFdx().mul(0.7),
    1,
    bed.y.dFdy().mul(0.7)
  ).normalize();
  const ray = refract(incident, normal, 1 / 1.345);
  const depth = float(0.27)
    .sub(bed.y.mul(0.112))
    .add(edge.mul(0.07))
    .div(ray.y.abs().max(0.1));
  const bottom = p.add(ray.xz.mul(vec2(1, -1)).mul(depth.div(6)));
  const lamp = bottom.distance(vec2(0.28, 0.75)).mul(-2.85).exp().mul(2.92);
  const scatter = noise(bottom.mul(7))
    .mul(0.18)
    .add(noise(bottom.mul(43)).mul(0.038));
  const drape = texture(sim.surface, bottom).level(0).x.max(0).mul(-3.8).exp();
  const beads = inclusions(mix(bottom, p, 0.72), 62).add(
    inclusions(bottom, 113).mul(0.57)
  );
  const attenuation = sim.u.tint
    .max(vec3(0.002))
    .log()
    .mul(depth.mul(3.74))
    .exp();
  const caustic = radius.sub(0.473).mul(88).abs().negate().exp().mul(1.6);
  const glow = lamp.add(scatter).add(caustic).add(0.19).mul(drape);
  const nutrient = bed.x
    .sub(0.96)
    .max(0)
    .mul(vec3(0.37, 0.21, 0.035));
  const grazing = incident.y.abs().oneMinus().pow(5);
  const top = incident.x.mul(0.68).sub(incident.z.mul(0.74));
  const strip = smoothstep(0.001, 0.019, top.sub(0.51).abs())
    .oneMinus()
    .mul(smoothstep(0.28, 0.52, p.y));
  const sheen = vec3(0.68, 0.87, 1).mul(strip.mul(0.13).add(grazing.mul(0.32)));
  return attenuation
    .mul(glow)
    .add(sheen)
    .add(color('#ffe4af').mul(beads.mul(0.29)))
    .add(nutrient)
    .add(vec3(0.24, 0.34, 0.42).mul(grazing.mul(0.45)));
}

export function spores(p, s) {
  const { age, mass, details } = s;
  const grit = grain(p, 1937);
  const band = age.mul(0.215).add(details.z.mul(1.25)).cos().mul(0.5).add(0.5);
  const shade = details.w
    .mul(0.83)
    .add(details.z.mul(0.48))
    .add(band.mul(0.3))
    .add(0.22)
    .saturate();
  const sage = mix(color('#09373a'), color('#86aa96'), shade);
  const charcoal = mix(color('#120e1b'), color('#6c5654'), shade);
  const core = mix(sage, charcoal, smoothstep(0, 2, mass.z));
  const veil = smoothstep(4, 23, age.add(details.z.mul(11)).add(grit.mul(5)));
  return mix(color('#fff2da'), core, veil).mul(grit.mul(0.45).add(0.77));
}
