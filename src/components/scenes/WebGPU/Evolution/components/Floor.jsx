import React, { memo, useEffect, useMemo } from 'react';

import {
  abs,
  fract,
  fwidth,
  length,
  max,
  mix,
  positionWorld,
  smoothstep,
  uniform,
} from 'three/tsl';
import * as THREE from 'three/webgpu';

function createFloorMaterial() {
  const u = {
    floor: uniform(new THREE.Color('#f7f6f3')),
    grid: uniform(new THREE.Color('#d9d7d1')),
    fade: uniform(new THREE.Color('#f2f1ee')),
  };
  const material = new THREE.MeshStandardNodeMaterial({ roughness: 1 });
  const { xz } = positionWorld;
  const cell = abs(fract(xz.sub(0.5)).sub(0.5)).div(fwidth(xz));
  const line = smoothstep(0, 1.4, max(0, cell.x.min(cell.y))).oneMinus();
  const base = mix(u.floor, u.grid, line);
  material.colorNode = mix(base, u.fade, smoothstep(10, 34, length(xz)));
  return { material, uniforms: u };
}

function Floor({ config, onPick, visible }) {
  const floor = useMemo(createFloorMaterial, []);

  useEffect(() => {
    floor.uniforms.floor.value.set(config.floorColor);
    floor.uniforms.grid.value.set(config.gridColor);
    floor.uniforms.fade.value.set(config.backgroundColor);
  }, [config.backgroundColor, config.floorColor, config.gridColor, floor]);

  useEffect(() => () => floor.material.dispose(), [floor]);

  return (
    <mesh
      material={floor.material}
      onClick={(event) => {
        if (event.delta > 4) return;
        event.stopPropagation();
        onPick?.(event.point.x, event.point.z);
      }}
      receiveShadow
      rotation-x={-Math.PI / 2}
      visible={visible}
    >
      <planeGeometry args={[80, 80]} />
    </mesh>
  );
}

export default memo(Floor);
