import React, { memo, useEffect, useMemo, useRef } from 'react';

import { useFrame } from '@react-three/fiber';

import { attribute, mix, positionLocal, smoothstep } from 'three/tsl';
import { DoubleSide, MeshStandardNodeMaterial } from 'three/webgpu';

import { bodyMatrix } from '../utils/boneDriver';
import ivyGeometry from '../utils/ivy';

function Ivy({ body, origin, phase, placements }) {
  const mesh = useRef();
  const geometry = useMemo(
    () => ivyGeometry(placements, origin),
    [placements, origin]
  );
  const material = useMemo(() => {
    const m = new MeshStandardNodeMaterial({
      side: DoubleSide,
      vertexColors: true,
      roughness: 0.86,
    });
    const growth = attribute('growth', 'float');
    const reach = phase.cos().oneMinus().mul(0.37).add(0.42);
    m.positionNode = mix(
      attribute('root', 'vec3'),
      positionLocal,
      smoothstep(growth, growth.add(0.13), reach)
    );
    return m;
  }, [phase]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  useEffect(() => () => material.dispose(), [material]);
  useFrame(() => {
    bodyMatrix(body, mesh.current.matrix);
    mesh.current.matrixWorldNeedsUpdate = true;
  });
  return (
    <mesh
      ref={mesh}
      geometry={geometry}
      material={material}
      matrixAutoUpdate={false}
      castShadow
      receiveShadow
    />
  );
}
export default memo(Ivy);
