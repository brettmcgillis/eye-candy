import {
  Fn,
  If,
  float,
  hash,
  instanceIndex,
  instancedArray,
  ivec2,
  mix,
  smoothstep,
  textureStore,
  uint,
  vec2,
  vec4,
} from 'three/tsl';

import { readOnly, writeOnly } from '@utils/storageField';

import { coord } from './simShaders';

const heading = (a) => vec2(a.cos(), a.sin());

export default function createAgents(n, points, u) {
  const count = 8192;
  const agents = instancedArray(count, 'vec4');
  const splat = writeOnly(points);
  const clear = Fn(() => {
    textureStore(splat, coord(n), vec4(0));
  })().compute(n * n);
  const scatter = Fn(() => {
    const id = float(instanceIndex).add(u.seed);
    const a = hash(id).mul(Math.PI * 2);
    const center = u.picked
      ? u.paint.greaterThan(0).select(u.picked.element(0).zw, u.stroke.zw)
      : u.stroke.zw;
    const offset = heading(a).mul(hash(id.add(12347)));
    const start = center.add(offset.mul(u.radius)).toVar();
    If(u.bolts.greaterThan(0).and(u.paint.equal(0)), () => {
      const origin = u.seeds.element(instanceIndex.mod(uint(u.count))).xyz;
      start.assign(origin.xy.add(offset.mul(origin.z)));
    });
    const wake = u.boltGrowth
      .mul(u.paint.oneMinus())
      .mul(float(0.42).sub(start.y).max(0))
      .mul(210)
      .add(1);
    const fresh = vec4(
      start,
      a,
      hash(id.add(35799)).lessThan(u.active).select(wake, 0)
    );
    agents
      .element(instanceIndex)
      .assign(
        u.replace
          .greaterThan(hash(id.add(39841).add(u.tick.mul(317))))
          .select(fresh, agents.element(instanceIndex))
      );
  })().compute(count);

  function move([mass, gel]) {
    const bed = readOnly(gel);
    const colonies = readOnly(mass);
    const sample = (p) => bed.load(ivec2(p.mul(n)));
    return Fn(() => {
      const val = agents.element(instanceIndex).toVar();
      If(val.w.greaterThan(0).and(val.w.lessThanEqual(u.tick.add(1))), () => {
        const scout = hash(float(instanceIndex).add(81213)).lessThan(
          mix(0.019, 0.056, u.lifecycle)
        );
        const explore = scout.select(
          mix(1, smoothstep(3, 10, u.tick), u.lifecycle),
          0
        );
        const sense = (a) => {
          const pos = val.xy.add(heading(a).mul(0.015));
          const medium = sample(pos);
          const score = medium.w
            .mul(explore.mul(1.12).oneMinus())
            .add(medium.x.mul(0.36))
            .sub(medium.z.mul(3))
            .sub(medium.y)
            .sub(
              colonies
                .load(ivec2(pos.mul(n)))
                .dot(vec4(1))
                .min(1)
            );
          return pos.distance(vec2(0.5)).lessThan(0.49).select(score, -4);
        };
        const left = sense(val.z.sub(0.63)).toVar();
        const right = sense(val.z.add(0.63)).toVar();
        const front = sense(val.z).toVar();
        const rand = hash(float(instanceIndex).add(u.tick.mul(437))).sub(0.5);
        val.z.addAssign(
          front
            .lessThan(left.max(right))
            .select(
              left.greaterThan(right).select(-0.44, 0.44),
              rand.mul(explore.mul(0.21).add(0.19))
            )
        );
        const next = val.xy.add(
          heading(val.z).mul(
            mix(
              0.0029,
              smoothstep(3, 38, u.tick)
                .mul(0.00246)
                .add(0.00014)
                .add(explore.mul(0.00072)),
              u.lifecycle
            )
          )
        );
        const medium = sample(next);
        If(
          next
            .distance(vec2(0.5))
            .greaterThan(0.495)
            .or(medium.z.greaterThan(0.1))
            .or(
              colonies
                .load(ivec2(next.mul(n)))
                .dot(vec4(1))
                .greaterThan(2)
            ),
          () => {
            val.z.addAssign(2.8);
          }
        ).Else(() => {
          val.xy.assign(next);
        });
        If(sample(val.xy).y.greaterThan(0.6), () => {
          val.w.assign(0);
        }).Else(() => {
          textureStore(splat, ivec2(val.xy.mul(n)), vec4(1));
        });
        agents.element(instanceIndex).assign(val);
      });
    })().compute(count);
  }
  return { clear, scatter, move };
}
