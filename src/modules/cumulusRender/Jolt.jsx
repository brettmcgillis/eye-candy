import React, { useRef } from 'react';

import { useFrame } from '@react-three/fiber';

import { performancePress, thumbPress } from '@modules/cumulus';

import { performanceTime, posed } from './clayMoments';
import { TAP_HOLD, tapNow } from './useSkullTap';

const SHOVE = [0, -0.05, -0.09];

// How far a thumb pushes the head: back and down.
export function joltAt(controls, clock) {
  const t = performanceTime(controls, clock);
  if (t === null) {
    const tap = tapNow(controls, posed(clock.elapsedTime));
    if (!tap) return [0, 0, 0];
    const { hit } = thumbPress(tap.since, TAP_HOLD);
    return tap.localNormal.toArray().map((axis) => axis * -0.1 * hit);
  }
  const { hit } = performancePress(t);
  return SHOVE.map((axis) => axis * hit);
}

export default function Jolt({ controls, children }) {
  const group = useRef();
  useFrame(({ clock }) => {
    group.current.position.set(...joltAt(controls, clock));
  });
  return <group ref={group}>{children}</group>;
}
