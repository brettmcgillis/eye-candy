import {
  Fn,
  Loop,
  cameraPosition,
  color,
  float,
  mix,
  mx_noise_float as noise,
  positionWorld,
  reflect,
  refract,
  smoothstep,
  texture,
  vec2,
  vec3,
} from 'three/tsl';

import isMobileDevice from '@utils/isMobileDevice';

import { grain } from './surface';

const field = (sim, p) => texture(sim.immersion, p).level(0);
const lateral = (ray) => ray.xz.mul(vec2(1, -1));

export function surfaceNormal(sim, p) {
  const h = (x, y) => {
    const q = p.add(vec2(x / 256, y / 256));
    return field(sim, q).w.sub(texture(sim.bed, q).level(0).y.mul(0.046));
  };
  const dx = h(-1, 0).sub(h(1, 0));
  const dz = h(0, 1).sub(h(0, -1));
  return vec3(dx, 12 / 256, dz).normalize();
}

export function sky(ray) {
  const a = ray.x.add(ray.z.mul(0.46));
  const b = ray.z.sub(ray.x.mul(0.46));
  const strip = smoothstep(0.018, 0.049, a.add(0.13).abs())
    .oneMinus()
    .mul(smoothstep(0.18, 0.57, b.negate()));
  const softbox = smoothstep(0.17, 0.33, b.add(0.86).abs())
    .oneMinus()
    .mul(smoothstep(0.15, 0.42, a.abs()).oneMinus());
  const rim = smoothstep(0.75, 0.87, ray.x.abs());
  const bounce = smoothstep(0.74, 0.81, a.abs()).mul(
    smoothstep(0.91, 0.955, a.abs()).oneMinus()
  );
  return vec3(0.79, 0.9, 1).mul(
    strip
      .mul(3.8)
      .add(softbox.mul(1.15))
      .add(rim.mul(5.8))
      .add(bounce.mul(3.4))
      .add(0.065)
  );
}

export function air(p, scale) {
  const tile = p.mul(scale);
  const seed = grain(p, scale);
  const d = tile
    .fract()
    .sub(
      vec2(seed.mul(71).fract(), seed.mul(153).fract()).mul(0.51).add(0.245)
    );
  const r = d.div(seed.mul(39).fract().mul(0.176).add(0.055));
  const dist = r.length();
  const edge = smoothstep(0.81, 1.09, dist).oneMinus();
  const highlight = smoothstep(
    0.07,
    0.39,
    r.sub(vec2(-0.37, 0.49)).length()
  ).oneMinus();
  const caustic = smoothstep(0.48, 0.79, dist).mul(
    smoothstep(0, 0.58, r.y.negate())
  );
  return highlight
    .mul(1.9)
    .add(caustic.mul(0.83))
    .sub(dist.mul(0.36))
    .mul(edge)
    .mul(smoothstep(0.875, 0.976, seed));
}

function lightTable(sim, p, at, ray) {
  const glass = refract(ray, vec3(0, 1, 0), sim.u.ior.div(1.49));
  const base = at.add(lateral(glass).mul(0.008).div(glass.y.abs().max(0.1)));
  const radius = base.distance(vec2(0.5));
  const lamp = base
    .distance(vec2(0.2, 0.82))
    .mul(-5.1)
    .exp()
    .mul(3.15)
    .add(base.distance(vec2(0.85, 0.32)).mul(-7).exp().mul(0.53));
  const rings = radius
    .sub(0.46)
    .mul(78)
    .abs()
    .negate()
    .exp()
    .mul(radius.mul(390).sin().mul(0.6).add(0.78));
  const shadow = field(sim, base.add(vec2(-0.03, -0.022))).y;
  const glassEdge = smoothstep(0.48, 0.5, radius);
  const frosted = noise(base.mul(135))
    .mul(0.023)
    .add(noise(base.mul(6)).mul(0.041));
  const area = (v) =>
    v.dFdx().x.mul(v.dFdy().y).sub(v.dFdy().x.mul(v.dFdx().y)).abs();
  const focusing = area(p).div(area(base).max(0.00000001)).clamp(0.38, 2.7);
  const power = lamp
    .add(0.095)
    .add(frosted)
    .add(rings.mul(lamp.add(0.18)))
    .mul(shadow.mul(-1.55).exp())
    .mul(mix(1, focusing, 0.44));
  return mix(vec3(power), vec3(0.09, 0.082, 0.074), glassEdge);
}

function integrate(sim, p, bottom, distance, extinction, ray) {
  const steps = isMobileDevice() ? 4 : 7;
  return Fn(() => {
    const transmittance = vec3(1).toVar();
    const scattered = vec3(0).toVar();
    const ds = distance.div(steps);
    const jitter = grain(p, 1567).mul(0.32).add(0.34);
    const ambient = field(sim, mix(p, bottom, 0.55).add(vec2(-0.012, 0.015)))
      .y.mul(-1.15)
      .exp();
    const filament = noise(p.mul(83).add(noise(p.mul(27)).mul(1.6))).mul(0.14);
    Loop(steps, ({ i }) => {
      const t = float(i).add(jitter).div(steps);
      const at = mix(p, bottom, t);
      const density = field(sim, at);
      const mature = smoothstep(0.33, 0.98, density.x);
      const fringe = mix(density.x, density.y, t.sqrt());
      const wisps = filament.mul(fringe.mul(7).saturate());
      const roots = smoothstep(0.09, 0.68, fringe.add(wisps)).mul(
        smoothstep(0.24, 0.92, t.sub(mature.mul(0.25))).oneMinus()
      );
      const mold = density.z.div(density.y.max(0.001)).saturate();
      const pigment = mix(vec3(1, 0.51, 0.18), vec3(0.74, 0.84, 0.65), mold);
      const diffuse = density.y
        .mul(0.68)
        .add(roots.mul(12))
        .add(0.043)
        .mul(sim.u.scatter);
      const sigma = extinction.add(diffuse).add(roots.mul(3));
      const pass = sigma.mul(ds).negate().exp();

      const incoming = mix(vec3(1, 0.78, 0.54), pigment, fringe).mul(ambient);
      scattered.addAssign(
        transmittance
          .mul(pass.oneMinus())
          .mul(diffuse.div(sigma.max(vec3(0.0001))))
          .mul(incoming)
      );
      transmittance.mulAssign(pass);
    });
    return scattered.add(transmittance.mul(lightTable(sim, p, bottom, ray)));
  })();
}

export default function gelVolume(sim, p, s) {
  const normal = surfaceNormal(sim, p);
  const incident = positionWorld.sub(cameraPosition).normalize();
  const ray = refract(incident, normal, sim.u.ior.reciprocal());
  const distance = field(sim, p)
    .w.sub(s.bed.y.mul(0.046))
    .add(0.235)
    .div(ray.y.negate().max(0.45));
  const bottom = p.add(lateral(ray).mul(distance.div(6)));
  const extinction = sim.u.tint
    .max(vec3(0.004))
    .log()
    .negate()
    .mul(sim.u.extinction.div(0.235));
  let bulk = integrate(sim, p, bottom, distance, extinction, ray);
  if (sim.threads) {
    const fiber = texture(sim.threads, mix(p, bottom, 0.065)).level(0).xy;
    const shade = texture(
      sim.threads,
      mix(p, bottom, 0.16).add(vec2(-0.001, 0.001))
    ).level(0).xy;
    const pigment = mix(
      vec3(0.84, 0.74, 0.48),
      vec3(0.58, 0.45, 0.32),
      fiber.y
    );
    bulk = mix(
      bulk.mul(shade.dot(vec2(0.46)).oneMinus()),
      pigment,
      fiber.dot(vec2(0.76)).saturate()
    );
  }
  if (sim.cinema) {
    const stain = field(sim, mix(p, bottom, 0.33)).y;
    const edge = stain.mul(field(sim, p).x.oneMinus());
    const dye = mix(
      vec3(1.25, 0.58, 0.21),
      vec3(0.38, 0.76, 0.53),
      field(sim, p).z.mul(3).saturate()
    );
    bulk = bulk.mul(mix(vec3(1), dye, edge)).add(dye.mul(edge).mul(0.12));
  }
  const germ = smoothstep(0.35, 3.1, s.age)
    .mul(smoothstep(5, 13, s.age).oneMinus())
    .mul(sim.u.lifecycle);
  bulk = mix(bulk, vec3(1.28, 0.97, 0.58), germ.mul(0.87));
  const bubbles = air(mix(p, bottom, 0.24), 39).add(
    air(mix(p, bottom, 0.79), 79).mul(0.68)
  );
  const nutrient = s.bed.x
    .sub(0.96)
    .max(0)
    .mul(vec3(0.35, 0.22, 0.05));
  const f0 = sim.u.ior.sub(1).div(sim.u.ior.add(1)).pow(2);
  const fresnel = mix(
    f0,
    1,
    incident.dot(normal).negate().saturate().oneMinus().pow(5)
  );
  const reflection = sky(reflect(incident, normal));
  const lightCatch = smoothstep(0.03, 0.21, normal.xz.length());
  const glint = reflection.mul(lightCatch.mul(0.067));
  return mix(
    bulk
      .add(glint)
      .add(color('#ffedcf').mul(bubbles))
      .add(nutrient)
      .max(vec3(0)),
    reflection,
    fresnel
  );
}
