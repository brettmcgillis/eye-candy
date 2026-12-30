import React, { useRef } from 'react';

import { useFrame } from '@react-three/fiber';

import { performancePress, thumbPress } from '@modules/cumulus';

import { momentTime, performanceTime, posed } from './clayMoments';
import { TAP_HOLD, tapNow } from './useSkullTap';

const SHOVE = [0, -0.05, -0.09];

// Where the performance knocks the head: back and down under the thumb, and a
// shiver on alternate poses in the rain.
export function joltAt(controls, clock) {
  const t = performanceTime(controls, clock);
  if (t === null) {
    const tap = tapNow(controls, posed(clock.elapsedTime));
    if (!tap) return [0, 0, 0];
    const { hit } = thumbPress(tap.since, TAP_HOLD);
    return tap.localNormal.toArray().map((axis) => axis * -0.1 * hit);
  }
  const { hit } = performancePress(t);
  const rain = momentTime(controls, 'cloud rain', clock);
  const cold = rain !== null && rain > 2 && rain < 4.5;
  const side = Math.round(t * 12) % 2 ? 0.008 : -0.008;
  const shiver = cold ? side : 0;
  return SHOVE.map((axis, i) => axis * hit + (i === 0 ? shiver : 0));
}

export default function Jolt({ controls, children }) {
  const group = useRef();
  useFrame(({ clock }) => {
    group.current.position.set(...joltAt(controls, clock));
  });
  return <group ref={group}>{children}</group>;
}
