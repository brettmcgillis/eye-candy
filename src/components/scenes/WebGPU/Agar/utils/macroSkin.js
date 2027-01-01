import {
  color,
  mix,
  mx_noise_float as noise,
  positionLocal,
  smoothstep,
  texture,
  uv,
  vec2,
  vec3,
} from 'three/tsl';
import {
  BackSide,
  DoubleSide,
  MeshBasicNodeMaterial,
  MeshPhysicalNodeMaterial,
} from 'three/webgpu';

import { ageTissue } from './decay';
import { pigment } from './maturation';
import { jelly, occlusion, spores } from './optics';
import { submergedAgarHeight } from './submergedOptics';
import { cubicField, grain, sample, surfaceNormalView } from './surface';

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

export function colonyUnderside(sim) {
  const m = new MeshBasicNodeMaterial({ side: BackSide });
  const p = uv();
  const s = sample(sim, p);
  const { age, height, details } = s;
  const fluid = cubicField(sim.immersion, p, 256);
  const basalY = submergedAgarHeight(fluid, s);
  m.positionNode = vec3(positionLocal.xy, basalY);
  m.maskNode = s.radius.lessThan(0.5).and(age.greaterThan(0.36));

  const { dry, bio, tissue } = culturePigment(sim, p, s);
  const yeast = smoothstep(0, 1.5, s.mass.w);
  const shadow = occlusion(sim, p, height);

  // Use the real 3D upper colony height for optical thickness & backlit transmission
  // while keeping the underside geometry flat-to-slightly-sunken into the agar.
  const opticalDepth = height.sub(basalY).max(0).mul(3.8).add(age.mul(0.028));
  const transmittance = opticalDepth.mul(-1.75).exp();

  // Compute subtle downward-facing relief from the sunken basal creases & radial grooves.
  const readSink = (dx, dy) => {
    const q = p.add(vec2(dx, dy));
    return submergedAgarHeight(
      cubicField(sim.immersion, q, 256),
      sample(sim, q)
    );
  };
  const sx = readSink(-0.003, 0).sub(readSink(0.003, 0));
  const sz = readSink(0, 0.003).sub(readSink(0, -0.003));
  const basalNorm = vec3(sx, -0.042, sz).normalize();
  const slopeShade = basalNorm
    .dot(vec3(-0.32, -0.88, -0.34).normalize())
    .mul(0.45)
    .add(0.58);

  // Reverse-side mycology detail: concentric growth rings, radial basal hyphae striations,
  // and sunken biofilm fold crevices.
  const micro = noise(p.mul(175))
    .mul(0.14)
    .add(noise(p.mul(460)).mul(0.07));
  const radialNoise = noise(p.mul(52).add(details.z.mul(2.8)));
  const striations = radialNoise
    .mul(6.5)
    .add(age.mul(0.18))
    .sin()
    .mul(0.11)
    .add(0.92);
  const rings = age.mul(0.32).add(details.z.mul(2.2)).sin().mul(0.18).add(0.86);
  const foldRelief = details.y
    .mul(0.78)
    .add(0.22)
    .mul(rings)
    .mul(
      noise(p.mul(68).add(details.z.mul(1.8)))
        .mul(0.24)
        .add(0.84)
    );
  const textureDetail = mix(
    rings.mul(striations),
    foldRelief,
    bio.max(yeast.mul(0.5))
  );

  // Reverse side of mold colonies is slightly warmer/ochre-brown basal mycelium than the spore top.
  const reverseTint = mix(
    tissue,
    mix(color('#593b21'), color('#a88454'), transmittance),
    dry.mul(0.34)
  );
  const margin = smoothstep(0.38, 3.0, age).oneMinus();
  const backlitHue = mix(
    reverseTint,
    color('#f5d196'),
    transmittance
      .mul(0.44)
      .add(margin.mul(0.48))
      .add(details.y.mul(bio).mul(0.24))
  );

  const core = reverseTint
    .mul(vec3(0.46, 0.39, 0.33))
    .mul(textureDetail.add(micro))
    .mul(slopeShade)
    .mul(shadow.mul(0.48).add(0.52));
  const sss = backlitHue
    .mul(vec3(1.24, 0.96, 0.64))
    .mul(transmittance.mul(0.95).add(margin.mul(0.38)).add(0.12))
    .mul(textureDetail.mul(0.72).add(0.28))
    .mul(slopeShade)
    .mul(sim.u.scatter.mul(0.4).add(0.46));

  m.colorNode = core.mul(0.42).add(sss);
  return m;
}

export default function macroSkin(sim, under = false) {
  const m = new MeshPhysicalNodeMaterial({
    clearcoat: 0.8,
    clearcoatRoughness: 0.14,
    ...(under ? { side: DoubleSide } : null),
  });
  const p = uv();
  const s = sample(sim, p);
  const { age, height, details, vein } = s;
  if (under && sim.immersion) {
    const fluid = cubicField(sim.immersion, p, 256);
    const basalY = submergedAgarHeight(fluid, s);
    // Keep every triangle straddling the age=0.36 discard contour flat on basalY
    // (lifting only strictly inside age>=2.2) so no masked boundary triangle can tear open.
    const stitchedY = mix(
      basalY.add(0.0008),
      height,
      smoothstep(2.2, 11.5, age)
    );
    m.positionNode = vec3(positionLocal.xy, stitchedY);
  } else {
    m.positionNode = vec3(positionLocal.xy, height);
  }
  m.maskNode = s.radius.lessThan(0.5);
  const { dry, bio, tissue } = culturePigment(sim, p, s);
  const shadow = occlusion(sim, p, height);
  m.roughnessNode = dry.mul(0.77).add(0.19);
  m.clearcoatNode = dry.oneMinus().mul(0.78);
  if (sim.immersion) {
    const pool = texture(sim.immersion, p).level(0);
    const poolHeight = pool.w.sub(s.bed.y.mul(0.046));
    const emergence = height.sub(poolHeight);
    m.maskNode = under
      ? s.radius.lessThan(0.5).and(age.greaterThan(0.36))
      : s.radius
          .lessThan(0.5)
          .and(emergence.greaterThan(0.0006))
          .and(age.greaterThan(0.45));
    const wetEdge = smoothstep(0, 0.075, emergence).oneMinus();
    m.roughnessNode = mix(m.roughnessNode, 0.18, wetEdge);
    m.clearcoatNode = under ? 0.08 : m.clearcoatNode.max(wetEdge);
    const tint = sim.u.tint.sqrt();
    const imbibed = tissue.mul(mix(vec3(1), tint, wetEdge.mul(0.61)));
    const backlit = pool.y.oneMinus().mul(wetEdge).mul(sim.u.scatter);
    if (under) {
      const shoulder = smoothstep(0.36, 5.5, age).oneMinus();
      const topTrans = height
        .sub(poolHeight)
        .max(0)
        .mul(-1.9)
        .exp()
        .mul(0.58)
        .add(0.24);
      const moundBody = mix(
        tissue.mul(vec3(0.68, 0.62, 0.54)),
        color('#f5d8a4'),
        topTrans.mul(0.45).add(shoulder.mul(0.52))
      ).mul(shadow.mul(0.4).add(0.6));
      m.colorNode = moundBody.mul(0.42);
      m.emissiveNode = moundBody
        .mul(vec3(1.18, 0.96, 0.68))
        .mul(shoulder.mul(0.35).add(0.68));
    } else {
      m.colorNode = imbibed.mul(shadow);
      m.emissiveNode = imbibed.mul(0.036).add(tint.mul(backlit).mul(0.48));
    }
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
  const pores = under
    ? noise(p.mul(190))
        .mul(dry)
        .mul(0.003)
        .add(noise(p.mul(440)).mul(0.0015))
    : grain(p, 1600).mul(dry).mul(0.004);
  const fine = noise(p.mul(112).add(details.z.mul(1.6)))
    .mul(0.009)
    .mul(bio);
  m.normalNode = surfaceNormalView(
    p,
    height.add(pores).add(fine).add(vein.mul(0.008))
  );
  m.clearcoatNormalNode = m.normalNode;
  return m;
}
