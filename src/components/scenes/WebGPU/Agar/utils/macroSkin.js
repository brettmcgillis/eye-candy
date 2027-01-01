import {
  color,
  mix,
  mx_noise_float as noise,
  positionLocal,
  smoothstep,
  texture,
  uv,
  vec3,
} from 'three/tsl';
import { MeshPhysicalNodeMaterial } from 'three/webgpu';

import { ageTissue } from './decay';
import { pigment } from './maturation';
import { jelly, occlusion, spores } from './optics';
import { grain, relief, sample } from './surface';

export function culturePigment(sim, p, s) {
  const { mold, mass, details } = s;
  const dry = smoothstep(0, 1.5, mold);
  const bio = smoothstep(0, 1.5, mass.y);
  const wet = mix(
    color('#800523'),
    color('#fc5943'),
    details.w.add(0.36).saturate()
  );
  const folds = mix(
    color('#a84110'),
    color('#ffe5b1'),
    details.y.mul(0.75).add(details.w.mul(0.41)).add(0.21)
  );
  const velvet = spores(p, s);
  let tissue = mix(
    mix(mix(wet, folds, bio), velvet, dry),
    pigment(s, wet, folds, velvet),
    sim.u.lifecycle
  );
  if (sim.cinema) tissue = ageTissue(s, p, tissue);
  return { dry, bio, tissue };
}

export default function macroSkin(sim) {
  const m = new MeshPhysicalNodeMaterial({
    clearcoat: 0.8,
    clearcoatRoughness: 0.14,
  });
  const p = uv();
  const s = sample(sim, p);
  const { age, height, details, vein } = s;
  m.positionNode = vec3(positionLocal.xy, height);
  m.maskNode = s.radius.lessThan(0.5);
  const { dry, bio, tissue } = culturePigment(sim, p, s);
  const shadow = occlusion(sim, p, height);
  m.roughnessNode = dry.mul(0.77).add(0.19);
  m.clearcoatNode = dry.oneMinus().mul(0.78);
  if (sim.immersion) {
    const pool = texture(sim.immersion, p).level(0);
    const emergence = height.sub(pool.w);
    m.maskNode = s.radius
      .lessThan(0.5)
      .and(emergence.greaterThan(0.0006))
      .and(age.greaterThan(0.45));
    const wetEdge = smoothstep(0, 0.075, emergence).oneMinus();
    m.roughnessNode = mix(m.roughnessNode, 0.18, wetEdge);
    m.clearcoatNode = m.clearcoatNode.max(wetEdge);
    const tint = sim.u.tint.sqrt();
    const imbibed = tissue.mul(mix(vec3(1), tint, wetEdge.mul(0.61)));
    const backlit = pool.y.oneMinus().mul(wetEdge).mul(sim.u.scatter);
    m.colorNode = imbibed.mul(shadow);
    m.emissiveNode = imbibed.mul(0.036).add(tint.mul(backlit).mul(0.48));
  } else {
    const pulse = sim.u.tick
      .mul(0.16)
      .add(p.x.mul(35))
      .sin()
      .mul(0.16)
      .add(0.83);
    const gel = mix(jelly(sim, p, s), color('#ffb514').mul(pulse), vein);
    const cover = smoothstep(0.28, 1.68, age.add(grain(p, 930).mul(0.35)));

    m.colorNode = mix(gel.mul(0.33), tissue, cover).mul(shadow);
    m.emissiveNode = gel
      .mul(cover.oneMinus())
      .mul(0.69)
      .mul(shadow.sqrt())
      .add(tissue.mul(cover).mul(0.036));
  }
  const pores = grain(p, 1600).mul(dry).mul(0.004);
  const fine = noise(p.mul(112).add(details.z.mul(1.6)))
    .mul(0.009)
    .mul(bio);
  m.normalNode = relief(pores.add(fine).add(vein.mul(0.008)));
  m.clearcoatNormalNode = m.normalNode;
  return m;
}
