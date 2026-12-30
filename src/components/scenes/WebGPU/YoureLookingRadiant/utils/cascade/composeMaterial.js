import {
  Fn,
  clamp,
  exp,
  float,
  floor,
  ivec2,
  max,
  mix,
  positionLocal,
  step,
  storage,
  texture,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import * as THREE from 'three/webgpu';

// Filled solid cells count for this much against a free one, so light
// never crosses a thin wall but the field stays continuous at its edge.
const SOLID_WEIGHT = 0.3;

const REQUIRED = [
  'N',
  'ambient',
  'bodyTint',
  'exposure',
  'lightAttr',
  'sceneAttr',
  'screenShapes',
  'size',
  'span',
];

// Free space shows mean radiance fluence / 2pi and a light its own radiance,
// as Orion Reed's canvas does. The light field is filtered from the cascade
// grid; every shape's coverage and colour come from the screen-sized layer.
export default function buildCascadeComposeMaterial(inputs) {
  const missing = REQUIRED.filter((key) => inputs[key] === undefined);
  if (missing.length > 0) {
    throw new Error(
      `buildCascadeComposeMaterial missing: ${missing.join(', ')}`
    );
  }

  const { N, ambient, bodyTint, exposure, size, span } = inputs;
  const scene = storage(inputs.sceneAttr, 'vec4', N * N).toReadOnly();
  const light = storage(inputs.lightAttr, 'vec4', N * N).toReadOnly();

  const index = (c) => {
    const k = clamp(c, ivec2(0), ivec2(N - 1));
    return k.x.mul(N).add(k.y);
  };

  const material = new THREE.MeshBasicNodeMaterial({
    side: THREE.DoubleSide,
    toneMapped: false,
  });

  material.colorNode = Fn(() => {
    const p = vec2(
      positionLocal.x.mul(size.x),
      positionLocal.y.mul(size.y).negate()
    ).div(size.y);
    const g = p.div(span).add(0.5).mul(N).sub(0.5);
    const base = floor(g);
    const f = g.sub(base);
    const cell = ivec2(base);

    const sum = vec3(0).toVar();
    const weight = float(0).toVar();

    [0, 1, 2, 3].forEach((k) => {
      const dx = k % 2;
      const dy = Math.floor(k / 2);
      const i = index(cell.add(ivec2(dx, dy)));
      const wx = dx ? f.x : f.x.oneMinus();
      const wy = dy ? f.y : f.y.oneMinus();
      const solid = step(0.999, scene.element(i).w);
      const w = wx.mul(wy).mul(mix(float(1), float(SOLID_WEIGHT), solid));
      sum.addAssign(light.element(i).xyz.mul(w));
      weight.addAssign(w);
    });

    const field = sum.div(max(weight, 1e-6));
    const crisp = texture(
      inputs.screenShapes,
      vec2(positionLocal.x.add(0.5), positionLocal.y.add(0.5))
    );
    const cover = crisp.w;
    const own = crisp.xyz.div(max(cover, 1e-6));
    const lit = step(1e-4, max(own.x, max(own.y, own.z)));
    const radiance = mix(field.add(ambient), own, cover);
    const shown = exp(radiance.mul(exposure).negate()).oneMinus();
    const dark = cover.mul(lit.oneMinus());

    return vec4(shown.add(bodyTint.mul(dark)), 1);
  })();

  return material;
}
