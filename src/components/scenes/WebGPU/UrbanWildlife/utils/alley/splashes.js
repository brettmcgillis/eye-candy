import { Vector4 } from 'three';
import {
  Fn,
  Loop,
  exp,
  float,
  int,
  length,
  normalize,
  sin,
  smoothstep,
  uniform,
  uniformArray,
  vec2,
} from 'three/tsl';

export const SPLASH_COUNT = 48;
const SPEED = 0.32;
const DECAY = 2.2;
const WAVES = 70;

export function createSplashes() {
  const points = Array.from(
    { length: SPLASH_COUNT },
    () => new Vector4(0, 0, -100, 0)
  );
  const store = {
    points,
    array: uniformArray(points, 'vec4'),
    now: uniform(0),
    cursor: 0,
    emit(x, z, amp) {
      points[store.cursor].set(x, z, store.now.value, amp);
      store.cursor = (store.cursor + 1) % SPLASH_COUNT;
    },
  };
  return store;
}

export const splashRipples = Fn(([store, planar]) => {
  const grad = vec2(0).toVar();
  Loop({ start: int(0), end: int(SPLASH_COUNT), type: 'int' }, ({ i }) => {
    const s = store.array.element(i);
    const v = planar.sub(s.xy);
    const d = length(v);
    const age = store.now.sub(s.z);
    const ring = d.sub(age.mul(SPEED));
    const band = smoothstep(0.06, 0, ring.abs());
    const wave = sin(ring.mul(WAVES))
      .mul(band)
      .mul(exp(age.mul(-DECAY)))
      .mul(s.w);
    grad.addAssign(normalize(v.add(0.0001)).mul(wave));
  });
  return grad.mul(float(0.5));
});
