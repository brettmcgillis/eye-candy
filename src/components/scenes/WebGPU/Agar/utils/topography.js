import {
  Fn,
  float,
  ivec2,
  mix,
  mx_noise_float as noise,
  smoothstep,
  texture,
  textureLoad,
  textureStore,
  vec2,
  vec4,
} from 'three/tsl';

import { writeOnly } from '@utils/storageField';

import { damage } from './decay';
import { coord } from './simShaders';

export default function topography(n, [mass, gel], target, immersion, cinema) {
  const output = writeOnly(target);
  return Fn(() => {
    const q = coord(n);
    const p = vec2(q).add(0.5).div(n);
    const culture = textureLoad(mass, q);
    const bed = textureLoad(gel, q);
    const age = culture.dot(vec4(1));
    const mold = smoothstep(0, 2, culture.x.add(culture.z));
    const bio = smoothstep(0, 3, culture.y);
    const lift = age.mul(-0.018).exp().oneMinus().sqrt();
    const foundation = smoothstep(0, 6, age);
    const grain = noise(p.mul(86));
    const cloud = noise(p.mul(11));
    const warp = noise(p.mul(26).add(cloud.mul(1.3)));
    const ridges = warp
      .mul(5.2)
      .add(age.mul(0.22))
      .add(grain.mul(0.38))
      .sin()
      .abs()
      .pow(0.62);
    const bands = age.mul(0.235).add(warp.mul(1.3)).cos();
    const folds = age
      .mul(0.32)
      .mul(bio)
      .sin()
      .mul(0.011)
      .add(ridges.mul(0.065));
    const tuft = cloud
      .mul(0.105)
      .add(warp.mul(0.048))
      .add(grain.mul(0.019))
      .add(bands.mul(0.018));
    const form = mix(
      float(0.23).add(cloud.mul(0.065)),
      float(0.435).add(tuft),
      mold
    );
    const mound = lift.mul(form).add(foundation.mul(folds.mul(bio).add(0.036)));
    const edge = smoothstep(0.479, 0.5, p.distance(vec2(0.5))).pow(2);
    let body = mound;
    if (cinema) {
      const { dry, cracks } = damage(p, age, cloud, warp);
      body = mound.mul(dry.mul(0.52).oneMinus()).sub(cracks.mul(0.044));
    }
    const gStep = Math.max(2, Math.round(n / 256));
    const sampleGroove = (dx, dy) =>
      textureLoad(
        gel,
        ivec2(q.x.add(dx).clamp(0, n - 1), q.y.add(dy).clamp(0, n - 1))
      ).y;
    const nearGroove = sampleGroove(gStep, 0)
      .add(sampleGroove(-gStep, 0))
      .add(sampleGroove(0, gStep))
      .add(sampleGroove(0, -gStep))
      .mul(0.25);
    const scrapeBerm = nearGroove
      .mul(bed.y.oneMinus())
      .mul(smoothstep(0.6, 8, age));
    const height = body
      .mul(smoothstep(0, 17, age).mul(0.67).add(0.33))
      .add(scrapeBerm.mul(0.085))
      .add(smoothstep(0.035, 0.65, bed.w).mul(0.036))
      .add(edge.mul(0.071))
      .sub(bed.y.mul(0.128));
    if (immersion) {
      const boundary = texture(immersion, p).level(0);
      const cap = height.sub(smoothstep(0, 21, age).mul(0.055)).sub(0.012);
      const wet = boundary.w
        .sub(bed.y.mul(0.046))
        .add(smoothstep(0.035, 0.65, bed.w).mul(0.032));
      textureStore(output, q, vec4(cap.max(wet), ridges, warp, cloud));
    } else textureStore(output, q, vec4(height, ridges, warp, cloud));
  })().compute(n * n);
}
