import React, { memo, useEffect, useMemo } from 'react';

import { Color } from 'three';
import { abs, smoothstep, uniform, uv } from 'three/tsl';
import * as THREE from 'three/webgpu';

function BackGlow({ z, bottom, width, height, color, intensity }) {
  const u = useMemo(
    () => ({ color: uniform(new Color()), intensity: uniform(1) }),
    []
  );

  const material = useMemo(() => {
    const m = new THREE.MeshBasicNodeMaterial({
      fog: false,
      toneMapped: false,
    });
    const p = uv();
    const vertical = smoothstep(1, 0, p.y).pow(2.2);
    const horizontal = smoothstep(0.5, 0.15, abs(p.x.sub(0.5)));
    m.colorNode = u.color.mul(u.intensity).mul(vertical).mul(horizontal);
    return m;
  }, [u]);

  useEffect(() => {
    u.color.value.set(color);
    u.intensity.value = intensity;
  }, [u, color, intensity]);

  useEffect(() => () => material.dispose(), [material]);

  return (
    <mesh position={[0, bottom + height / 2, z]} material={material}>
      <planeGeometry args={[width, height]} />
    </mesh>
  );
}

export default memo(BackGlow);
