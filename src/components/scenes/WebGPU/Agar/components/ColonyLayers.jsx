import React, { memo, useMemo } from 'react';

import {
  float,
  instanceIndex,
  normalViewGeometry,
  positionLocal,
  positionViewDirection,
  uv,
  varying,
  vec3,
} from 'three/tsl';
import {
  InstancedBufferGeometry,
  MeshBasicNodeMaterial,
  PlaneGeometry,
} from 'three/webgpu';

import isMobileDevice from '@utils/isMobileDevice';

import useResource from '../hooks/useResource';
import { spores } from '../utils/optics';
import { grain, sample, velvet } from '../utils/surface';
import Hyphae from './Hyphae';

function ColonyLayers({ sim, under = false }) {
  const layers = isMobileDevice() ? 3 : 6;
  const geometry = useMemo(() => {
    const grid = new PlaneGeometry(6, 6, 144, 144);
    const g = new InstancedBufferGeometry();
    g.index = grid.index;
    g.attributes = grid.attributes;
    g.instanceCount = layers;
    return g;
  }, [layers]);
  const material = useMemo(() => {
    const m = new MeshBasicNodeMaterial();
    const p = uv();
    const s = sample(sim, p);
    const level = float(instanceIndex).add(1).div(layers);
    const thickness = level.mul(sim.u.fuzz).mul(0.035).mul(s.emerged);
    m.positionNode = vec3(positionLocal.xy, s.height.add(thickness));
    const fiber = sim.macro
      ? grain(p.add(s.details.z.mul(varying(level)).mul(0.002)), 1120)
      : grain(p, 1150);
    m.maskNode = s.mold
      .mul(s.emerged)
      .greaterThan(0.54)
      .and(fiber.greaterThan(varying(level).mul(0.64).add(0.32)))
      .and(sim.u.fuzz.greaterThan(0));
    const rim = normalViewGeometry.dot(positionViewDirection).oneMinus().pow(2);
    m.colorNode = sim.macro
      ? spores(p, s)
          .mul(varying(level).mul(0.54).add(0.47))
          .mul(s.details.w.mul(0.45).add(0.89))
      : velvet(p, s).mul(varying(level).mul(0.62).add(0.61)).add(rim.mul(0.34));
    return m;
  }, [layers, sim]);
  useResource(geometry);
  useResource(material);
  return (
    <>
      {sim.macro && <Hyphae sim={sim} under={under} />}
      <mesh rotation-x={-Math.PI / 2} geometry={geometry} material={material} />
    </>
  );
}
export default memo(ColonyLayers);
