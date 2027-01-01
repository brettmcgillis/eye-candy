import {
  mix,
  mx_noise_float as noise,
  smoothstep,
  vec3,
  vec4,
} from 'three/tsl';

export function damage(p, age, cloud, warp) {
  const dry = smoothstep(52, 134, age.add(cloud.mul(38)));
  const seam = noise(p.mul(18).add(warp.mul(0.55))).abs();
  const cracks = smoothstep(0.006, 0.056, seam).oneMinus().mul(dry);
  return { dry, cracks };
}

export function ageTissue(s, p, tissue) {
  const { dry, cracks } = damage(p, s.age, s.details.w, s.details.z);
  return mix(
    tissue,
    tissue.mul(vec3(0.51, 0.35, 0.25)).add(vec3(0.105, 0.054, 0.015)),
    dry
  ).mul(cracks.mul(0.72).oneMinus());
}

export function succession(at, prev, food, field, age, phase) {
  const exhausted = smoothstep(95, 142, prev.dot(vec4(1))).mul(
    smoothstep(0.08, 0.42, food).oneMinus()
  );
  const weather = noise(at.mul(26)).add(noise(at.mul(94)).mul(0.28));
  const breach = exhausted.mul(smoothstep(-0.1, 0.45, weather)).mul(phase);
  const rival = field.mul(prev.saturate().oneMinus());
  const invade = rival
    .dot(vec4(1))
    .greaterThan(0.045)
    .and(breach.greaterThan(0.32));
  age.assign(invade.select(rival.mul(18).clamp(0, 3), age));
  return invade;
}
