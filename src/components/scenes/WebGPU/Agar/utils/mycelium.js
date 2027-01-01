import {
  Fn,
  If,
  Loop,
  atomicLoad,
  atomicMax,
  atomicStore,
  float,
  hash,
  instanceIndex,
  instancedArray,
  ivec2,
  mix,
  smoothstep,
  textureLoad,
  textureStore,
  uint,
  vec2,
  vec4,
} from 'three/tsl';
import { HalfFloatType } from 'three/webgpu';

import createFieldTexture, { writeOnly } from '@utils/storageField';

import { brushHit } from './brush';
import { coord } from './simShaders';

const size = 1024;
const count = 3072;
const direction = (a) => vec2(a.cos(), a.sin());
const total = (v) => v.dot(vec4(1));

export default function mycelium(n, u, a, b) {
  const tips = instancedArray(count, 'vec4');
  const next = instancedArray(count, 'vec4');
  const tracks = instancedArray(size * size, 'uint').toAtomic();
  const field = createFieldTexture(size, size);
  field.type = HalfFloatType;
  const output = writeOnly(field);
  const cell = tracks.element(instanceIndex);
  const erase = Fn(() => {
    atomicStore(cell, uint(0));
    textureStore(output, coord(size), vec4(0));
  })().compute(size * size);
  const reset = Fn(() => {
    tips.element(instanceIndex).assign(vec4(0));
  })().compute(count);
  const resolve = Fn(() => {
    const code = atomicLoad(cell).toVar();
    const p = coord(size);
    const age = u.tick.sub(float(code.shiftRight(8)));
    const tint = code.bitAnd(128).equal(0).select(vec2(1, 0), vec2(0, 1));
    const weight = float(code.bitAnd(127))
      .div(127)
      .mul(smoothstep(35, 95, age).oneMinus());
    const ink = tint.mul(weight);
    textureStore(output, p, vec4(ink, ink.mul(smoothstep(6, 18, age))));
  })().compute(size * size);
  const cut = Fn(() => {
    const p = coord(size);
    const at = vec2(p).add(0.5).div(size);
    If(brushHit(at, u).greaterThan(0), () => {
      atomicStore(cell, uint(0));
      textureStore(output, p, vec4(0));
    });
  })().compute(size * size);

  function walk([mass, bed, signal], from, to) {
    const sample = (map, p) => textureLoad(map, ivec2(p.mul(n)));
    return Fn(() => {
      const id = instanceIndex;
      const slot = id.mod(8);
      const tip = from.element(id).toVar();
      const key = float(id)
        .add(u.seed)
        .add(u.tick.mul(4099))
        .add(tip.w.mul(8317))
        .abs();
      const random = hash(key).toVar();
      If(tip.w.equal(0), () => {
        If(slot.equal(0), () => {
          const seed = key.add(tip.x.mul(65521)).toVar();
          const p = vec2(hash(seed), hash(seed.add(9349))).toVar();
          If(
            u.lifecycle
              .greaterThan(0)
              .and(u.tick.lessThan(35))
              .and(id.lessThan(256)),
            () => {
              const center = u.seeds.element(
                id.mod(16).equal(0).select(0, 2)
              ).xy;
              p.assign(center.add(p.sub(0.5).mul(0.038)));
            }
          );
          const here = sample(mass, p);
          const angle = hash(seed.add(2841)).mul(6.283185);
          const ahead = sample(mass, p.add(direction(angle).mul(0.006)));
          tip.x.assign(p.x);
          If(
            here.x
              .max(here.z)
              .greaterThan(0.6)
              .and(total(ahead).lessThan(0.2))
              .and(
                u.tick.greaterThanEqual(
                  u.lifecycle.mul(here.x.greaterThan(here.z).select(3, 16))
                )
              ),
            () => {
              tip.assign(
                vec4(p, angle, here.x.greaterThan(here.z).select(44, -44))
              );
            }
          );
        }).Else(() => {
          const parent = from
            .element(id.sub(slot).add(slot.sub(1).shiftRight(1)))
            .toVar();
          const forkAt = slot
            .lessThan(3)
            .select(37, 18)
            .sub(float(slot.mod(2)).mul(7))
            .sub(hash(float(id)).mul(4).floor());
          If(parent.w.abs().equal(forkAt), () => {
            const turn = random
              .mul(0.67)
              .add(0.4)
              .mul(slot.mod(2).equal(0).select(1, -1));
            const life = slot.lessThan(3).select(24, 11);
            tip.assign(
              vec4(parent.xy, parent.z.add(turn), parent.w.sign().mul(life))
            );
          });
        });
      }).Else(() => {
        const sage = tip.w.greaterThan(0);
        const rival = (v) => total(v).sub(sage.select(v.x, v.z));
        const score = (angle) => {
          const p = tip.xy.add(direction(angle).mul(0.009));
          const medium = sample(bed, p);
          const pressure = rival(sample(signal, p)).mul(u.inhibition);
          const value = medium.x
            .sub(medium.y)
            .sub(medium.z.mul(4))
            .sub(pressure.mul(3))
            .sub(total(sample(mass, p)).min(1));
          return p.distance(vec2(0.5)).lessThan(0.493).select(value, -5);
        };
        const bend = score(tip.z.add(0.7))
          .sub(score(tip.z.sub(0.7)))
          .mul(2)
          .clamp(-0.46, 0.46)
          .toVar();
        tip.z.addAssign(bend.add(random.sub(0.5).mul(0.69)));
        const dest = tip.xy
          .add(
            direction(tip.z)
              .mul(hash(float(id)).mul(0.00095).add(0.00133))
              .mul(mix(1, sage.select(0.81, 1.16), u.lifecycle))
          )
          .toVar();
        const medium = sample(bed, dest);
        const stop = dest
          .distance(vec2(0.5))
          .greaterThan(0.496)
          .or(medium.z.add(medium.y).greaterThan(0.23))
          .or(medium.x.lessThan(0.15))
          .or(rival(sample(mass, dest)).greaterThan(0.13))
          .or(rival(sample(signal, dest)).mul(u.inhibition).greaterThan(0.16));
        If(stop, () => {
          tip.w.assign(0);
        }).Else(() => {
          // Pack time above species and coverage so crossing tips resolve independently of dispatch order.
          const thickness = slot
            .equal(0)
            .select(115, slot.lessThan(3).select(83, 52));
          const weight = thickness.mul(
            smoothstep(0, 8, tip.w.abs()).mul(0.7).add(0.3)
          );
          const code = uint(u.tick)
            .shiftLeft(8)
            .add(uint(sage.select(0, 128)));
          Loop(5, ({ i }) => {
            const center = mix(tip.xy, dest, float(i).mul(0.25))
              .mul(size)
              .sub(0.5);
            const base = ivec2(center);
            [
              [0, 0],
              [1, 0],
              [0, 1],
              [1, 1],
            ].forEach((offset) => {
              const q = base.add(ivec2(...offset));
              const coverage = smoothstep(
                0.08,
                1.13,
                center.distance(vec2(q))
              ).oneMinus();
              const ink = uint(weight.mul(coverage));
              If(ink.greaterThan(0), () => {
                atomicMax(
                  tracks.element(q.y.mul(size).add(q.x)),
                  code.add(ink)
                );
              });
            });
          });
          tip.xy.assign(dest);
          tip.w.subAssign(tip.w.sign());
        });
      });
      to.element(id).assign(tip);
    })().compute(count);
  }
  const first = walk(a, tips, next);
  const second = walk(b, next, tips);
  const warm = walk(a, next, tips);
  return {
    field,
    first,
    second,
    cut,
    resolve,
    init(gl, blank) {
      gl.compute([erase, reset]);
      if (!blank)
        gl.compute([...Array(18).fill([first, warm]).flat(), resolve]);
    },
    dispose() {
      [field, erase, reset, resolve, cut, first, second, warm].forEach((item) =>
        item.dispose()
      );
    },
  };
}
