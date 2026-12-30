import React, { useRef } from 'react';

import { useFrame } from '@react-three/fiber';

import { momentTime, ramp } from './clayMoments';

const LIFT = 0.75;

// The halo steps up to make room for the rain cloud, and back down after it.
export default function HaloLift({ controls, children }) {
  const group = useRef();
  useFrame(({ clock }) => {
    const t = momentTime(controls, 'cloud rain', clock);
    const up = t === null ? 0 : ramp(t, 0, 0.6) - ramp(t, 5.2, 5.95);
    group.current.position.set(0, LIFT * up, 0);
  });
  return (
    <group ref={group} name="front-halo">
      {children}
    </group>
  );
}
