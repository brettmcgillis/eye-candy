import { Fn, smoothstep, texture, textureStore, vec2, vec4 } from 'three/tsl';
import { HalfFloatType } from 'three/webgpu';

import createFieldTexture, { writeOnly } from '@utils/storageField';

import { coord } from './simShaders';

// Two diffusion radii in a single separable pass pair. Distances are in dish UVs.
function blur(read, p, axis) {
  const sum = read(p).mul(0.227027);
  const near = axis.mul(1.384615);
  const far = axis.mul(3.230769);
  return sum
    .add(
      read(p.add(near))
        .add(read(p.sub(near)))
        .mul(0.316216)
    )
    .add(
      read(p.add(far))
        .add(read(p.sub(far)))
        .mul(0.07027)
    );
}

export default function diffusion(mass, bed) {
  const size = 256;
  const make = () => {
    const field = createFieldTexture(size, size);
    field.type = HalfFloatType;
    return field;
  };
  const scratch = make();
  const field = make();
  const x = writeOnly(scratch);
  const y = writeOnly(field);
  const horizontal = Fn(() => {
    const q = coord(size);
    const p = vec2(q).add(0.5).div(size);
    const density = (at) => {
      const m = texture(mass, at).level(0);
      const amount = smoothstep(0, 7, m.dot(vec4(1)));
      return vec2(amount, amount.mul(m.x.add(m.z).mul(0.5).saturate()));
    };
    const tight = blur(density, p, vec2(0.005, 0));
    const diffuse = blur(density, p, vec2(0.017, 0));
    textureStore(x, q, vec4(tight, diffuse));
  })().compute(size * size);
  const vertical = Fn(() => {
    const q = coord(size);
    const p = vec2(q).add(0.5).div(size);
    const sample = (at) => texture(scratch, at).level(0);
    const tight = blur(sample, p, vec2(0, 0.005)).xy;
    const diffuse = blur(sample, p, vec2(0, 0.017)).zw;
    const medium = texture(bed, p).level(0);
    const rim = smoothstep(0.476, 0.5, p.distance(vec2(0.5))).pow(2);
    const height = tight.x
      .mul(0.043)
      .add(diffuse.x.mul(0.012))
      .add(rim.mul(0.084))
      .sub(medium.y.mul(0.112));
    textureStore(y, q, vec4(tight.x, diffuse.x, diffuse.y, height));
  })().compute(size * size);
  return {
    field,
    passes: [horizontal, vertical],
    dispose() {
      horizontal.dispose();
      vertical.dispose();
      scratch.dispose();
      field.dispose();
    },
  };
}
