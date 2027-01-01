import React, { memo, useLayoutEffect, useMemo, useRef } from 'react';

import { useFrame } from '@react-three/fiber';

import { Matrix4 } from 'three/webgpu';

const MAX_BLOCKERS = 64;

function BlockerObjects({ sim }) {
  const mesh = useRef();
  const matrix = useMemo(() => new Matrix4(), []);
  const hidden = useMemo(() => new Matrix4().makeScale(0, 0, 0), []);
  const last = useRef(-1);

  useLayoutEffect(() => {
    const inst = mesh.current;
    if (!inst) return;
    // Keep WebGPU's compiled instance matrix uniform array at full capacity
    // instead of baking length 1 on the first dropped blocker.
    inst.count = MAX_BLOCKERS;
    for (let i = 0; i < MAX_BLOCKERS; i += 1) {
      inst.setMatrixAt(i, hidden);
    }
    inst.instanceMatrix.needsUpdate = true;
    inst.visible = false;
  }, [hidden]);

  useFrame(() => {
    const inst = mesh.current;
    if (!inst || last.current === sim.revision) return;
    last.current = sim.revision;
    const { length } = sim.blockers;
    inst.visible = length > 0;
    if (length === 0) return;
    for (let i = 0; i < MAX_BLOCKERS; i += 1) {
      if (i < length) {
        const [x, y] = sim.blockers[i];
        inst.setMatrixAt(
          i,
          matrix.makeTranslation((x - 0.5) * 6, 0.085, (0.5 - y) * 6)
        );
      } else {
        inst.setMatrixAt(i, hidden);
      }
    }
    inst.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh
      args={[undefined, undefined, MAX_BLOCKERS]}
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
