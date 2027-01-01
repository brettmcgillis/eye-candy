import {
  color,
  mix,
  mx_noise_float as noise,
  smoothstep,
  vec2,
  vec4,
} from 'three/tsl';

export function development(at, prev, u, rate, spread) {
  const phase = u.tick;
  const wake = smoothstep(vec4(1, 9, 15, 5), vec4(5, 17, 23, 10), vec4(phase));
  const grain = noise(at.mul(85));
  const channels = noise(at.mul(vec2(32, 18)).add(grain.mul(0.55)));
  const pleats = channels.mul(8).sin().mul(0.5).add(0.98);
  const buds = smoothstep(-0.32, 0.31, noise(at.mul(36)))
    .mul(1.4)
    .add(0.37);
  const fans = smoothstep(-0.5, 0.46, channels).mul(1.8).add(0.28);
  const velocity = vec4(1.25, pleats, fans, buds);
  const settled = smoothstep(vec4(2), vec4(9), prev);
  spread.mulAssign(velocity.mul(vec4(1, 1.85, 1.3, 1.5)));
  rate.mulAssign(
    wake.mul(
      mix(vec4(1.6, 1.95, 1.62, 2.25), vec4(1.8, 1.6, 2.65, 2.2), settled)
    )
  );
}

export function pigment(s, wet, folds, dry) {
  const { mass, details, age } = s;
  const old = smoothstep(69, 123, age.add(details.z.mul(13)));
  const crimson = mix(color('#ffc194'), wet, smoothstep(3, 18, mass.w));
  const film = mix(color('#ffddb2'), folds, smoothstep(7, 32, mass.y));
  const pale = mix(
    color('#fff2d8'),
    dry,
    smoothstep(5, 21, mass.x.add(mass.z.mul(0.62)))
  );
  const tissue = mix(
    mix(crimson, film, smoothstep(0, 1.5, mass.y)),
    pale,
    smoothstep(0, 1.5, s.mold)
  );
  const patina = mix(
    color('#761f14'),
    color('#a38a5b'),
    smoothstep(0, 3, mass.y.add(mass.x))
  );
  return mix(tissue, patina, old.mul(0.36));
}
