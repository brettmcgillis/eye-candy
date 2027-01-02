import React, { memo, useMemo } from 'react';

import {
  attribute,
  hash,
  instanceIndex,
  mix,
  positionLocal,
  smoothstep,
  varying,
  vec2,
  vec3,
} from 'three/tsl';
import {
  Float32BufferAttribute,
  InstancedBufferGeometry,
  MeshBasicNodeMaterial,
} from 'three/webgpu';

import isMobileDevice from '@utils/isMobileDevice';

import useResource from '../hooks/useResource';
import { submergedAgarHeight } from '../utils/submergedOptics';
import { cubicField, sample } from '../utils/surface';

// Height, radius and tone of each ring round a spore head, stem to crown.
const HEAD = [
  [0.02, 0.046, 1.05],
  [0.055, 0.069, 1.32],
  [0.094, 0.058, 1.62],
  [0.125, 0.004, 1.9],
];

function branches() {
  const sides = isMobileDevice() ? 5 : 7;
  const g = new InstancedBufferGeometry();
  const pos = [];
  const indices = [];
  const tone = [];
  function ring(x, y, z, r, t) {
    const k = tone.length;
    for (let i = 0; i < sides; i += 1) {
      const a = (i * Math.PI * 2) / sides;
      pos.push(x + r * Math.cos(a), y, z + r * Math.sin(a));
      tone.push(t * (0.73 + 0.27 * Math.cos(a)));
    }
    if (y !== 0 && k > 0 && t > 0) {
      for (let i = 0; i < sides; i += 1) {
        const j = k + i;
        const l = k + ((i + 1) % sides);
        indices.push(j - sides, j, l, l, l - sides, j - sides);
      }
    }
  }
  ring(0, 0, 0, 0.027, 0);
  ring(0.04, 0.52, 0, 0.021, 0.65);
  for (let i = 0; i < 3; i += 1) {
    const a = i * 2.094;
    const x = 0.18 * Math.cos(a);
    const z = 0.18 * Math.sin(a);
    const y = 0.83 + i * 0.095;
    ring(0.04, 0.52, 0, 0.019, 0);
    ring(x * 0.78, 0.68, z * 0.78, 0.015, 0.76);
    ring(x, y, z, 0.01, 0.86);
    HEAD.forEach(([lift, r, t]) => ring(x, y + lift, z, r, t));
  }
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('tone', new Float32BufferAttribute(tone, 1));
  g.setIndex(indices);
  g.instanceCount = isMobileDevice() ? 3500 : 11000;
  return g;
}
function Sporophores({ sim, under = false }) {
  const geo = useMemo(branches, []);
  const mat = useMemo(() => {
    const m = new MeshBasicNodeMaterial();
    const rand = (k) => hash(instanceIndex.add(k));
    const p = vec2(rand(321), rand(8214)).sub(0.5).mul(0.82).add(vec2(0.5));
    const s = sample(sim, p);
    const v = positionLocal;
    const angle = rand(89).mul(6.283);
    const turn = v.y.mul(rand(823).sub(0.5).mul(1.7)).add(angle);
    const drift = s.details.z.mul(0.35).add(rand(9).sub(0.5).mul(0.62));
    const lean = v.y.mul(v.y).mul(drift);
    const axis = vec3(
      v.x.mul(turn.cos()).sub(v.z.mul(turn.sin())).add(lean),
      v.y,
      v.z
        .mul(turn.cos())
        .add(v.x.mul(turn.sin()))
        .add(v.y.mul(s.details.w).mul(0.38))
    );
    const stage = smoothstep(4, 31, s.mold).mul(
      smoothstep(75, 142, s.mold).oneMinus().mul(0.8).add(0.2)
    );
    const clump = smoothstep(-0.55, 0.44, s.details.z.add(rand(67).sub(0.5)));
    const h = stage
      .mul(rand(17).mul(0.067).add(0.036))
      .mul(clump.mul(0.9).add(0.26))
      .mul(sim.u.fuzz);
    const root = p.sub(0.5).mul(6);
    const rootY =
      under && sim.immersion
        ? mix(
            submergedAgarHeight(cubicField(sim.immersion, p, 256), s),
            s.height,
            smoothstep(2.2, 11.5, s.age)
          ).sub(0.002)
        : s.height;
    m.positionNode = vec3(root.x, rootY, root.y.negate()).add(axis.mul(h));
    const tone = attribute('tone', 'float');
    const tint = mix(
      vec3(0.29, 0.44, 0.34),
      vec3(0.105, 0.052, 0.033),
      smoothstep(0, 4, s.mass.z)
    );
    const lit = tint.mul(tone.add(0.24)).add(tone.pow(4).mul(0.016));
    m.colorNode = varying(
      under
        ? lit.mul(0.82).add(vec3(0.65, 0.56, 0.42).mul(tone.pow(2)).mul(0.22))
        : lit
    );
    return m;
  }, [sim, under]);
  useResource(geo);
  useResource(mat);
  return <mesh geometry={geo} material={mat} frustumCulled={false} />;
}
export default memo(Sporophores);
