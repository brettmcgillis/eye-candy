import React, { memo, useMemo } from 'react';

import {
  cameraWorldMatrix,
  hash,
  instanceIndex,
  mix,
  positionLocal,
  smoothstep,
  texture,
  varying,
  vec2,
  vec3,
} from 'three/tsl';
import {
  DoubleSide,
  InstancedBufferGeometry,
  MeshBasicNodeMaterial,
  PlaneGeometry,
} from 'three/webgpu';

import isMobileDevice from '@utils/isMobileDevice';

import useResource from '../hooks/useResource';
import { spores } from '../utils/optics';
import { submergedAgarHeight } from '../utils/submergedOptics';
import { cubicField, sample } from '../utils/surface';

function createFilaments(sim, under = false) {
  const m = new MeshBasicNodeMaterial({ side: DoubleSide });
  const rand = (k) => hash(instanceIndex.add(k));
  const p = vec2(rand(420023), rand(680019));
  const s = sample(sim, p);
  const { x } = texture(sim.surface, p.add(vec2(0.003, 0))).level(0);
  const z = texture(sim.surface, p.add(vec2(0, 0.003))).level(0).x;
  const rawAxis = vec3(s.height.sub(x), 0.021, z.sub(s.height)).normalize();
  const axis = under
    ? vec3(rawAxis.x, rawAxis.y.max(0.45), rawAxis.z).normalize()
    : rawAxis;
  const bend = vec3(rand(23).sub(0.5), 0, rand(781).sub(0.5));
  const t = positionLocal.y.add(0.5);
  const strand = rand(698)
    .pow(2)
    .mul(0.056)
    .add(0.022)
    .mul(s.details.z.add(1.1))
    .mul(sim.u.fuzz);
  let alive = smoothstep(0.7, 3, s.mold).mul(s.emerged);
  if (sim.cinema)
    alive = alive
      .mul(smoothstep(64, 134, s.age).mul(0.79).oneMinus())
      .mul(smoothstep(-0.68, 0.22, s.details.z.add(rand(421).mul(0.54))));
  const direction = axis
    .add(bend.mul(t))
    .add(
      sim.cinema ? vec3(s.details.z, 0, s.details.w).mul(t.mul(t)) : vec3(0)
    );
  const across = cameraWorldMatrix.element(0).xyz;
  // Macro film is shot close enough to see single strands, so they thin out.
  const width = positionLocal.x
    .mul(sim.cinema ? 0.0026 : 0.006)
    .mul(t.mul(0.8).oneMinus());
  const center = p.sub(0.5).mul(6);
  const rootY =
    under && sim.immersion
      ? mix(
          submergedAgarHeight(cubicField(sim.immersion, p, 256), s),
          s.height,
          smoothstep(2.2, 11.5, s.age)
        ).sub(0.002)
      : s.height;
  m.positionNode = vec3(center.x, rootY, center.y.negate()).add(
    direction.mul(strand).mul(t).add(across.mul(width)).mul(alive)
  );
  const facing = axis.dot(vec3(-0.61, 0.64, 0.46)).max(0);
  const halo = smoothstep(9, 45, s.age).oneMinus();
  const rim = axis.z.negate().max(0).mul(0.47);
  const pigment = spores(p, s);
  const bright = mix(pigment, vec3(1, 0.92, 0.75), halo.mul(0.4).add(0.08));
  const lit = bright
    .mul(t.mul(0.78).add(0.45))
    .mul(facing.mul(0.74).add(0.49))
    .add(rim.mul(t));
  // Rounds the flat card off into a strand.
  const barrel = varying(positionLocal.x).mul(2).pow(2).mul(0.55).oneMinus();
  m.colorNode = varying(
    under
      ? lit
          .mul(0.75)
          .add(
            vec3(1.05, 0.94, 0.76).mul(t.pow(1.4)).mul(halo.mul(0.55).add(0.28))
          )
      : lit
  ).mul(barrel);
  return m;
}
function Hyphae({ sim, under = false }) {
  const geometry = useMemo(() => {
    const plane = new PlaneGeometry(1, 1, 1, isMobileDevice() ? 2 : 4);
    const g = new InstancedBufferGeometry();
    g.index = plane.index;
    g.attributes = plane.attributes;
    g.instanceCount = isMobileDevice() ? 35000 : 146000;
    return g;
  }, []);
  const material = useMemo(() => createFilaments(sim, under), [sim, under]);
  useResource(material);
  useResource(geometry);
  return <mesh frustumCulled={false} geometry={geometry} material={material} />;
}
export default memo(Hyphae);
