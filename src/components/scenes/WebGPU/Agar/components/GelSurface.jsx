import React, { memo, useMemo } from 'react';

import { color, mix, positionLocal, texture, uv, vec3 } from 'three/tsl';
import { MeshPhysicalNodeMaterial } from 'three/webgpu';

import useResource from '../hooks/useResource';
import gelVolume from '../utils/gelVolume';
import { slime } from '../utils/liquid';
import { relief, sample } from '../utils/surface';

function GelSurface({ sim }) {
  const material = useMemo(() => {
    const m = new MeshPhysicalNodeMaterial({
      color: '#000000',
      ior: 1.345,
      roughness: 0.135,
    });
    const p = uv();
    const s = sample(sim, p);
    const fluid = texture(sim.immersion, p).level(0);
    m.positionNode = vec3(positionLocal.xy, fluid.w.add(s.vein.mul(0.032)));
    m.maskNode = s.radius.lessThan(0.5);
    m.normalNode = relief(s.vein.mul(0.006));
    const pulse = sim.u.tick
      .mul(0.16)
      .add(p.x.mul(35))
      .sin()
      .mul(0.16)
      .add(0.83);
    const bulk = mix(
      gelVolume(sim, p, s),
      color('#271722'),
      s.bed.z.mul(sim.u.bolts).mul(0.86)
    );
    m.emissiveNode = mix(bulk, color('#ffb514').mul(pulse), s.vein);
    if (sim.cinema) {
      m.emissiveNode = slime(sim, p, bulk);
      m.normalNode = relief(s.bed.w.mul(0.035));
      m.colorNode = color('#d49313').mul(s.vein).mul(0.18);
    }
    return m;
  }, [sim]);
  useResource(material);
  return (
    <mesh rotation-x={-Math.PI / 2} material={material}>
      <planeGeometry args={[6, 6, 256, 256]} />
    </mesh>
  );
}
export default memo(GelSurface);
