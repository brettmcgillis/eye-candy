import React, { memo, useMemo } from 'react';

import {
  color,
  hash,
  instanceIndex,
  mix,
  normalView,
  positionLocal,
  smoothstep,
  varying,
  vec2,
  vec3,
} from 'three/tsl';
import {
  InstancedBufferGeometry,
  MeshPhysicalNodeMaterial,
  SphereGeometry,
} from 'three/webgpu';

import useResource from '../hooks/useResource';
import { meniscus } from '../utils/liquid';
import { sample } from '../utils/surface';

function GuttationDroplets({ sim }) {
  const geometry = useMemo(() => {
    const sphere = new SphereGeometry(1, 12, 8);
    const g = new InstancedBufferGeometry();
    g.index = sphere.index;
    g.attributes = sphere.attributes;
    g.instanceCount = 1250;
    return g;
  }, []);
  const material = useMemo(() => {
    const m = new MeshPhysicalNodeMaterial({
      clearcoat: 1,
      roughness: 0.09,
      transparent: true,
      opacity: 0.84,
    });
    const p = vec2(hash(instanceIndex), hash(instanceIndex.add(2800)));
    const { mass, height } = sample(sim, p);
    const r = hash(instanceIndex.add(5800))
      .pow(4)
      .mul(sim.macro ? 0.055 : 0.039)
      .add(0.012)
      .mul(sim.u.dew)
      .mul(smoothstep(13, 51, mass.x.add(mass.z).add(mass.w)));
    const center = p.sub(0.5).mul(6);
    m.positionNode = positionLocal
      .mul(r)
      .add(
        vec3(
          center.x,
          height
            .add(r.mul(0.84))
            .add(mass.w.lessThan(1).select(sim.u.fuzz.mul(0.017), 0)),
          center.y.negate()
        )
      );
    const amber = mix(
      color('#addbd6'),
      color('#fc880c'),
      sim.macro
        ? smoothstep(0, 1, mass.z).max(
            hash(instanceIndex.add(2400)).greaterThan(0.7).select(1, 0)
          )
        : smoothstep(0, 1, mass.z)
    );
    m.colorNode = varying(
      mix(amber, color('#b90518'), smoothstep(0, 1, mass.w))
    ).mul(normalView.z.mul(0.85).oneMinus());
    m.emissiveNode = vec3(
      smoothstep(0.94, 0.99, normalView.dot(vec3(-0.44, 0.54, 0.715))).mul(2)
    );
    if (sim.macro) {
      const pool = smoothstep(
        0.76,
        0.94,
        normalView.dot(vec3(0.21, -0.68, 0.7))
      );
      const reflection = smoothstep(
        0.93,
        0.99,
        normalView.dot(vec3(0.53, 0.54, 0.65))
      );
      m.emissiveNode = m.emissiveNode
        .add(varying(amber).mul(pool).mul(0.68))
        .add(reflection.mul(0.9));
      m.opacityNode = normalView.z.mul(0.39).oneMinus();
    }
    if (sim.cinema) Object.assign(m, meniscus(center, height, r, mass, amber));
    return m;
  }, [sim]);
  useResource(geometry);
  useResource(material);
  return <mesh frustumCulled={false} material={material} geometry={geometry} />;
}
export default memo(GuttationDroplets);
