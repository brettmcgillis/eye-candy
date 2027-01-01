import { float, mix, smoothstep, vec3 } from 'three/tsl';

export function agarTransmit(sim, dist) {
  return sim.u.tint
    .max(vec3(0.014))
    .log()
    .mul(dist.mul(sim.u.extinction).mul(0.24))
    .exp();
}

export function agarScatter(sim, dist, col) {
  const t = agarTransmit(sim, dist);
  const haze = dist.mul(-0.12).mul(sim.u.scatter).exp();
  const medium = sim.u.tint
    .mul(vec3(0.32, 0.2, 0.11))
    .add(vec3(0.018, 0.01, 0.004));
  return mix(medium, col.mul(t), haze);
}

export function overheadAir(ray) {
  const up = ray.y.clamp(0, 1);
  const a = ray.x.add(ray.z.mul(0.46));
  const b = ray.z.sub(ray.x.mul(0.46));
  // Moody studio ceiling with crisp sculpted softboxes matching gelVolume's sky().
  const ceiling = mix(
    vec3(0.06, 0.08, 0.11),
    vec3(0.32, 0.37, 0.44),
    smoothstep(0.08, 0.88, up)
  );
  const keyDist = ray.xz.distance(vec3(-0.22, -0.16, 0).xy);
  const keySoftbox = smoothstep(0.38, 0.2, keyDist).mul(
    smoothstep(0.36, 0.68, up)
  );
  const keyGlow = keyDist
    .mul(-2.8)
    .exp()
    .mul(smoothstep(0.15, 0.55, up));
  const strip = smoothstep(0.045, 0.13, a.add(0.16).abs())
    .oneMinus()
    .mul(smoothstep(0.08, 0.38, b.negate()))
    .mul(smoothstep(0.2, 0.54, up));
  const rimStrip = smoothstep(0.56, 0.68, ray.x.abs())
    .mul(smoothstep(0.84, 0.75, ray.x.abs()))
    .mul(smoothstep(0.22, 0.56, up));
  return ceiling
    .add(vec3(1.05, 0.98, 0.88).mul(keyGlow).mul(0.58))
    .add(vec3(1.25, 1.2, 1.12).mul(keySoftbox).mul(0.85))
    .add(vec3(0.88, 1.04, 1.22).mul(strip).mul(0.72))
    .add(vec3(0.78, 0.96, 1.18).mul(rimStrip).mul(0.65));
}

export function submergedAgarHeight(fluid, s) {
  // Remove diffusion.js's upward top-down rim bulge so submerged agar stays
  // level across open gel and depresses slightly downward beneath colonies.
  const flatAgar = fluid.w
    .sub(s.bed.y.mul(0.046))
    .sub(fluid.x.mul(0.043))
    .sub(fluid.y.mul(0.012));
  const dry = smoothstep(0, 1.5, s.mold);
  const bio = smoothstep(0, 1.5, s.mass.y);
  const yeast = smoothstep(0, 1.5, s.mass.w);
  const maturity = smoothstep(0.35, 22, s.age);
  const rootSink = maturity
    .mul(mix(0.008, 0.024, dry))
    .add(
      bio
        .mul(s.details ? s.details.y : float(0))
        .mul(0.009)
        .mul(maturity)
    )
    .add(yeast.mul(0.005).mul(maturity))
    .add(fluid.x.mul(0.006));
  return flatAgar.sub(rootSink);
}

export function snellFresnel(ior, cosI) {
  const sin2T = ior.mul(ior).mul(float(1).sub(cosI.mul(cosI)));
  const inWindow = smoothstep(1.018, 0.962, sin2T);
  const cosT = float(1).sub(sin2T).max(0.0001).sqrt();
  const f0 = ior.sub(1).div(ior.add(1)).pow(2);
  const inside = mix(f0, 1, cosT.oneMinus().pow(5));
  return {
    cosT,
    fresnel: mix(1, inside, inWindow),
    inWindow,
  };
}
