import React, { memo, useEffect, useMemo } from 'react';

import { Color } from 'three';
import { abs, smoothstep, uniform, uv } from 'three/tsl';
import * as THREE from 'three/webgpu';

function BackGlow({ z, width, color, intensity, lightIntensity }) {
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
    const vertical = smoothstep(1, 0, p.y).pow(1.6);
    const horizontal = smoothstep(0.5, 0.05, abs(p.x.sub(0.5)));
    m.colorNode = u.color.mul(u.intensity).mul(vertical).mul(horizontal);
    return m;
  }, [u]);

  useEffect(() => {
    u.color.value.set(color);
    u.intensity.value = intensity;
  }, [u, color, intensity]);

  useEffect(() => () => material.dispose(), [material]);

  return (
    <group position={[0, 0, z]}>
      <mesh position={[0, 5, 0]} material={material}>
        <planeGeometry args={[width, 10]} />
      </mesh>
      <pointLight
        position={[0, 3.2, 3.5]}
        color={color}
        intensity={lightIntensity}
        distance={14}
        decay={1.4}
      />
    </group>
  );
}

export default memo(BackGlow);
