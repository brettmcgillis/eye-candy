import React, { memo } from 'react';

import {
  CardboardBox,
  CardboardFlat,
  CardboardLeaning,
} from '@elements/Cardboard/Cardboard';
import Dumpster from '@elements/Dumpster/Dumpster';
import LowPolyRat from '@elements/LowPolyRat/LowPolyRat';
import ManholeCover from '@elements/ManholeCover/ManholeCover';

import ChainLinkFence from './ChainLinkFence';
import Drainpipe from './Drainpipe';

function AcUnit({ position }) {
  return (
    <group position={position}>
      <mesh castShadow>
        <boxGeometry args={[0.6, 0.45, 0.75]} />
        <meshStandardMaterial color="#8a8780" roughness={0.7} metalness={0.3} />
      </mesh>
      <mesh position={[-0.301, 0, 0]} rotation={[0, -Math.PI / 2, 0]}>
        <circleGeometry args={[0.17, 20]} />
        <meshStandardMaterial color="#1a1a1a" roughness={0.9} />
      </mesh>
      {[-0.25, 0.25].map((z) => (
        <group key={z} position={[0.02, -0.25, z]}>
          <mesh position={[0, -0.02, 0]}>
            <boxGeometry args={[0.72, 0.035, 0.04]} />
            <meshStandardMaterial
              color="#2b2b2b"
              roughness={0.6}
              metalness={0.6}
            />
          </mesh>
          <mesh position={[0.21, -0.2, 0]} rotation={[0, 0, -0.85]}>
            <boxGeometry args={[0.5, 0.03, 0.035]} />
            <meshStandardMaterial
              color="#2b2b2b"
              roughness={0.6}
              metalness={0.6}
            />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function AlleyProps({
  leftX,
  rightX,
  wallHeight,
  fenceZ,
  dumpsterZ,
  dumpsterRotY,
}) {
  return (
    <group>
      <Dumpster
        position={[rightX - 0.75, 0, dumpsterZ]}
        rotation={[0, dumpsterRotY, 0]}
        leftLidRotation={0}
        rightLidRotation={0}
      />
      <CardboardLeaning
        position={[rightX - 0.22, 0.2, 0.9]}
        rotation={[0, -Math.PI / 2, 0]}
        scale={0.6}
      />
      <CardboardBox
        position={[rightX - 0.55, 0.27, dumpsterZ + 1.6]}
        rotation={[0, 0.4, 0]}
        scale={0.7}
      />
      <CardboardFlat
        position={[leftX + 0.9, 0.02, -3.2]}
        rotation={[0, 0.35, 0]}
        scale={0.55}
      />
      <LowPolyRat
        position={[rightX - 1.5, 0.03, dumpsterZ + 0.9]}
        rotation={[0, 2.3, 0]}
        scale={0.1}
      />
      <ManholeCover position={[1.2, 0.012, -4.4]} />
      <ChainLinkFence leftX={leftX} rightX={rightX} z={fenceZ} />
      <Drainpipe wallX={leftX} z={2.2} height={wallHeight} />
      <AcUnit position={[rightX - 0.38, 2.7, -0.1]} />
    </group>
  );
}

export default memo(AlleyProps);
