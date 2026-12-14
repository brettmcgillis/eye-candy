import React, { memo, useMemo, useRef } from 'react';

import { useFrame } from '@react-three/fiber';

import * as THREE from 'three/webgpu';

import useStoryStore from '../../hooks/useStoryStore';
import { toWorld } from '../../utils/story/shots';

const INDOOR_ANCHOR = [-1, 1.5, 0];
const OUTDOOR_ANCHOR = [-5.8, 2, -8];
const HEIGHT = 1.15;
const GEOMETRY = new THREE.OctahedronGeometry(30, 0).scale(0.7, 1.15, 0.7);

const Marker = memo(function Marker({ anchor, index = 0, spot }) {
  const ref = useRef(null);
  const home = useMemo(
    () => toWorld(new THREE.Vector3(), spot, anchor),
    [anchor, spot]
  );

  useFrame(({ clock }) => {
    if (!ref.current) return;
    ref.current.rotation.y = clock.elapsedTime * 2;
    ref.current.position.y =
      home.y + Math.sin(clock.elapsedTime * 3 + index) * 14;
  });

  return (
    <mesh ref={ref} geometry={GEOMETRY} position={home}>
      <meshStandardMaterial
        color="#ffd23f"
        emissive="#ff9d00"
        emissiveIntensity={0.9}
        flatShading
      />
    </mesh>
  );
});

const Checkpoint = memo(function Checkpoint({ index, spot }) {
  const done = useStoryStore((state) => state.checked.includes(index));
  const place = useMemo(() => [spot[0], HEIGHT, spot[1]], [spot]);
  if (done) return null;
  return <Marker anchor={INDOOR_ANCHOR} index={index} spot={place} />;
});

export const FindMarker = memo(function FindMarker({ spot }) {
  return <Marker anchor={OUTDOOR_ANCHOR} spot={spot} />;
});

const Checkpoints = memo(function Checkpoints({ spots }) {
  return spots.map(({ label, spot }, index) => (
    <Checkpoint key={label} index={index} spot={spot} />
  ));
});

export default Checkpoints;
