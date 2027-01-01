import React, { memo, useMemo } from 'react';

import {
  color,
  mix,
  mx_noise_float as noise,
  positionLocal,
  smoothstep,
  uv,
  vec3,
} from 'three/tsl';
import { MeshPhysicalNodeMaterial } from 'three/webgpu';

import isMobileDevice from '@utils/isMobileDevice';

import useResource from '../hooks/useResource';
import macroSkin, { colonyUnderside } from '../utils/macroSkin';
import { gelColor, grain, relief, sample, velvet } from '../utils/surface';
import GelSurface from './GelSurface';

function createSkin(sim) {
  const p = uv();
  const s = sample(sim, p);
  const { mass, age, mold, vein, radius } = s;
  const material = new MeshPhysicalNodeMaterial({
    clearcoat: 0.25,
    clearcoatRoughness: 0.2,
  });
  material.positionNode = vec3(positionLocal.xy, s.height);
  material.maskNode = radius.lessThan(0.5);
  const bio = smoothstep(0, 2, mass.y);
  const velvetMask = smoothstep(0, 1, mold);
  const warp = noise(p.mul(37));
  const folds = noise(p.mul(29).add(warp.mul(0.68)))
    .mul(3.4)
    .add(age.mul(0.23))
    .sin()
    .abs()
    .pow(0.55);
  const pleat = mix(
    color('#a84e1f'),
    color('#ffe7b9'),
    folds.mul(0.68).add(0.27).add(warp.mul(0.32))
  );
  const yeast = mix(
    color('#8b081c'),
    color('#fe5247'),
    warp.add(0.45).saturate()
  );
  const wet = mix(yeast, pleat, bio);
  const culture = mix(wet, velvet(p, s), velvetMask);
  const glow = sim.u.tick.mul(0.19).add(p.x.mul(29)).sin().mul(0.18).add(0.88);
  const gel = gelColor(p, s, sim.u.tint);
  const exposed = mix(gel, color('#ffc31c').mul(glow), vein);
  const coverage = smoothstep(0.24, 1.6, age.add(grain(p, 920).mul(0.52)));
  material.colorNode = mix(exposed, culture, coverage);
  material.emissiveNode = exposed.mul(coverage.oneMinus()).mul(0.17);
  material.roughnessNode = velvetMask.mul(0.76).add(0.21);
  material.clearcoatNode = velvetMask.oneMinus().mul(0.56);
  material.normalNode = relief(
    folds
      .mul(bio)
      .mul(0.016)
      .add(grain(p, 1300).mul(velvetMask).mul(0.006))
      .add(vein.mul(0.009))
  );
  material.clearcoatNormalNode = material.normalNode;
  return material;
}
function AgarBed({ sim, under = false }) {
  const material = useMemo(
    () => (sim.macro ? macroSkin(sim, under) : createSkin(sim)),
    [sim, under]
  );
  const underside = useMemo(
    () => (under && sim.macro && sim.immersion ? colonyUnderside(sim) : null),
    [sim, under]
  );
  const steps = sim.macro
    ? Math.min(isMobileDevice() ? 256 : 512, sim.n)
    : sim.n / 2;
  useResource(material);
  useResource(underside);
  return (
    <>
      {sim.immersion && <GelSurface sim={sim} under={under} />}
      <mesh rotation-x={-Math.PI / 2} material={material}>
        <planeGeometry args={[6, 6, steps, steps]} />
      </mesh>
      {underside && (
        <mesh rotation-x={-Math.PI / 2} material={underside}>
          <planeGeometry args={[6, 6, steps, steps]} />
        </mesh>
      )}
    </>
  );
}
export default memo(AgarBed);
