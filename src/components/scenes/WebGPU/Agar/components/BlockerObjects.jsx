import React, { memo, useMemo, useRef } from 'react';

import { useFrame } from '@react-three/fiber';

import { Matrix4 } from 'three/webgpu';

function BlockerObjects({ sim }) {
  const mesh = useRef();
  const matrix = useMemo(() => new Matrix4(), []);
  const last = useRef(-1);
  useFrame(() => {
    if (last.current === sim.revision) return;
    last.current = sim.revision;
    mesh.current.count = sim.blockers.length;
    for (let i = 0; i < sim.blockers.length; i += 1) {
      const [x, y] = sim.blockers[i];
      mesh.current.setMatrixAt(
        i,
        matrix.makeTranslation((x - 0.5) * 6, 0.085, (0.5 - y) * 6)
      );
    }
    mesh.current.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh
      args={[undefined, undefined, 64]}
      ref={mesh}
      frustumCulled={false}
    >
      <sphereGeometry args={[0.114, 24, 16]} />
      <meshPhysicalMaterial
        color="#b3eeff"
        roughness={0.08}
        transmission={0.75}
        thickness={0.22}
        clearcoat={1}
      />
    </instancedMesh>
  );
}
export default memo(BlockerObjects);
