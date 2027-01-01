import {
  Fn,
  If,
  Loop,
  float,
  hash,
  instanceIndex,
  ivec2,
  mix,
  mx_noise_float as noise,
  select,
  smoothstep,
  texture,
  textureLoad,
  textureStore,
  vec2,
  vec4,
} from 'three/tsl';

import { writeOnly } from '@utils/storageField';

import { brushHit, scrapeProfile } from './brush';
import { succession } from './decay';
import { development } from './maturation';
import { sensitivity } from './speciesPalette';

export const coord = (n) => ivec2(instanceIndex.mod(n), instanceIndex.div(n));
const mask = (id) => vec4(0, 1, 2, 3).sub(id).abs().oneMinus().saturate();
const total = (v) => v.dot(vec4(1));
const around = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

export function clearPass(n, target) {
  const [mass, gel, signal] = target.map(writeOnly);
  return Fn(() => {
    const p = coord(n);
    textureStore(mass, p, vec4(0));
    textureStore(signal, p, vec4(0));
    textureStore(gel, p, vec4(0.88, 0, 0, 0));
  })().compute(n * n);
}

export function seedPass(n, target, u, macro) {
  const [mass, gel, signal] = target.map(writeOnly);
  return Fn(() => {
    const p = coord(n);
    const at = vec2(p).add(0.5).div(n);
    const wobble = noise(at.mul(25))
      .mul(0.009)
      .add(noise(at.mul(89)).mul(0.004));
    const warp = macro
      ? vec2(noise(at.mul(9)), noise(at.mul(10).add(41)))
          .mul(0.027)
          .add(vec2(noise(at.mul(42)), noise(at.mul(43).add(32))).mul(0.006))
      : vec2(0);
    const age = vec4(0).toVar();
    Loop(u.count, ({ i }) => {
      const point = u.seeds.element(i);
      const warpedDepth = point.z
        .sub(at.add(warp).distance(point.xy))
        .add(wobble)
        .mul(900)
        .max(0);
      const germ = point.z.sub(at.distance(point.xy)).mul(780).max(0);
      const depth = mix(warpedDepth, germ, u.lifecycle);
      const candidate = mask(point.w).mul(depth);
      if (macro) {
        const strongest = age.x.max(age.y).max(age.z).max(age.w);
        const rival = strongest.sub(age.dot(mask(point.w)));
        const gap = rival.min(depth).mul(0.82).add(6);
        age.assign(
          rival
            .greaterThan(0)
            .and(depth.greaterThan(0))
            .select(
              depth
                .greaterThan(strongest)
                .select(candidate.sub(gap).max(0), age.sub(gap).max(0)),
              age.max(candidate)
            )
        );
      } else age.assign(age.max(candidate));
    });
    const scratch = smoothstep(
      0.016,
      0.032,
      at.y.sub(at.x.mul(0.48)).sub(0.25).abs()
    )
      .oneMinus()
      .mul(u.scraped);
    age.mulAssign(scratch.oneMinus());
    if (macro)
      age.mulAssign(
        smoothstep(0.492, 0.498, at.distance(vec2(0.5))).oneMinus()
      );
    textureStore(mass, p, age);
    textureStore(signal, p, age.mul(0.12).saturate());
    textureStore(
      gel,
      p,
      vec4(
        float(0.88).sub(total(age).mul(0.004)).max(0.35),
        scratch,
        0,
        smoothstep(0.002, 0.007, at.distance(u.stroke.zw))
          .oneMinus()
          .mul(u.lifecycle)
      )
    );
  })().compute(n * n);
}

export function growthPass(n, source, target, points, u, macro, threads) {
  const [mass, bed, signal] = source;
  const [nextMass, nextBed, nextSignal] = target.map(writeOnly);

  return Fn(() => {
    const p = coord(n);
    const at = vec2(p).add(0.5).div(n);
    const inside = at.distance(vec2(0.5)).lessThan(0.498);
    const prev = textureLoad(mass, p).toVar();
    const gel = textureLoad(bed, p).toVar();
    const field = textureLoad(signal, p).toVar();
    const age = prev.toVar();
    const phase = u.advance;
    const avgBed = vec4(0).toVar();
    const diffusion = vec4(0).toVar();
    const incoming = vec4(0).toVar();
    around.forEach(([x, y]) => {
      const q = p.add(ivec2(x, y));
      avgBed.addAssign(textureLoad(bed, q).mul(0.25));
      diffusion.addAssign(
        textureLoad(signal, p.add(ivec2(x * 3, y * 3))).mul(0.25)
      );
      incoming.addAssign(textureLoad(mass, q).sub(0.22).clamp(0, 3).mul(0.25));
    });
    const strength = vec4(
      ...sensitivity.map((row) => field.dot(vec4(...row)))
    ).mul(u.inhibition);
    const rate = vec4(1, 0.82, 1.16, 0.66)
      .mul(gel.x.mul(1.35).min(1))
      .mul(
        macro
          ? noise(at.mul(32))
              .mul(0.15)
              .add(hash(instanceIndex).mul(0.09))
              .add(0.18)
              .clamp(0.045, 0.38)
          : 0.23
      )
      .mul(phase)
      .toVar();
    const spread = incoming
      .mul(0.36)
      .mul(strength.mul(8).oneMinus().saturate())
      .mul(gel.y.oneMinus())
      .toVar();
    if (threads) {
      const paths = texture(threads, at).level(0).zw;
      const routes = vec4(paths.x, 0, paths.y, 0);
      const blocked = strength.mul(5).saturate();
      const drift = noise(at.mul(49).add(u.tick.mul(0.006)))
        .mul(0.76)
        .add(0.62)
        .clamp(0.09, 1.23);
      spread.mulAssign(drift);
      spread.addAssign(
        routes.mul(1.8).mul(blocked.oneMinus()).mul(gel.y.oneMinus())
      );
      rate.mulAssign(
        mix(vec4(drift), vec4(1), prev.saturate()).add(routes.mul(0.56))
      );
      age.subAssign(
        blocked.mul(prev.mul(0.19).oneMinus().saturate()).mul(phase).mul(0.18)
      );
    }
    If(u.lifecycle.greaterThan(0), () => {
      development(at, prev, u, rate, spread);
    });
    const mature = prev.mul(1.4).saturate();
    age.addAssign(
      mix(
        spread.add(prev.mul(0.32)),
        vec4(0.68).mul(prev.mul(0.006).oneMinus().max(0.025)),
        mature
      ).mul(rate)
    );
    age.assign(
      age.sub(strength.sub(0.84).max(0).mul(phase).mul(0.4)).clamp(0, 155)
    );
    const reclaimed = u.cinema
      ? succession(at, prev, gel.x, field, age, phase)
      : null;
    const peak = age.x.max(age.y).max(age.z).max(age.w);
    age.assign(age.mul(peak.sub(age).mul(500).oneMinus().saturate()));
    let food = mix(gel.x, avgBed.x, phase.mul(0.18))
      .sub(total(age).min(1).mul(0.00085).add(gel.w.mul(0.001)).mul(phase))
      .max(0);
    if (reclaimed) food = reclaimed.select(0.48, food);
    const groove = mix(gel.y, avgBed.y, phase.mul(0.028)).mul(
      float(1).sub(phase.mul(0.0005))
    );
    const trail = mix(gel.w, avgBed.w, 0.28)
      .mul(mix(0.978, 0.989, u.lifecycle))
      .add(
        textureLoad(points, p)
          .x.mul(0.46)
          .mul(mix(1, smoothstep(0, 6, u.tick), u.lifecycle))
      )
      .min(1);
    const substrate = vec4(
      food,
      groove,
      gel.z,
      mix(gel.w, trail, phase)
    ).toVar();
    const hit = brushHit(at, u);
    const { cut, berm } = scrapeProfile(at, u);
    const block = hit.mul(u.tool.equal(6).select(1, 0));
    const feed = hit.mul(u.tool.equal(7).select(1, 0));
    const rimTrace = cut.mul(cut.oneMinus()).mul(4);
    const smear = hash(instanceIndex)
      .greaterThan(0.995)
      .select(incoming.mul(0.004).mul(rimTrace), vec4(0));
    const hasCulture = smoothstep(0.4, 3.5, total(prev));
    age.addAssign(prev.clamp(0, 40).mul(berm).mul(hasCulture).mul(0.24));
    age.assign(mix(age.min(155), smear, smoothstep(0, 0.28, cut)));
    age.assign(
      mix(age, mask(u.tool).mul(4), hit.mul(u.tool.lessThan(4).select(1, 0)))
    );
    substrate.x.assign(substrate.x.add(feed.mul(1.6)).min(2));
    substrate.y.assign(substrate.y.max(cut));
    substrate.z.assign(substrate.z.max(block));
    substrate.w.assign(
      substrate.w.max(hit.mul(u.tool.equal(4).select(1, 0))).mul(cut.oneMinus())
    );
    const open = inside.and(substrate.z.lessThan(0.32));
    const next = select(open, age, vec4(0));
    const inhibitor = mix(
      field,
      diffusion.mul(0.91).add(next.mul(0.2).saturate().mul(0.15)).min(1),
      phase.mul(0.58)
    );
    const nextField = reclaimed
      ? reclaimed.select(next.mul(0.12), inhibitor)
      : inhibitor;
    textureStore(nextSignal, p, nextField.mul(cut.oneMinus()));
    textureStore(nextMass, p, next);
    textureStore(nextBed, p, vec4(substrate.xyz, select(open, substrate.w, 0)));
  })().compute(n * n);
}
