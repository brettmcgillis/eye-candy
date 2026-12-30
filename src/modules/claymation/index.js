import { createContext, useContext, useRef } from 'react';

import { useFrame } from '@react-three/fiber';

import { boil, handmade, sculpt, sd } from 'claymation/kit';

export const ClayAmount = createContext(1);
export const useClayAmount = () => useContext(ClayAmount);

export function ClayClock() {
  const last = useRef(-1);
  useFrame(({ clock }) => {
    const frame = Math.floor(clock.elapsedTime * 12);
    if (frame !== last.current) {
      last.current = frame;
      boil(frame);
    }
  });
  return null;
}

export function sculptClay(shape, bounds, detail, amount = 0.025) {
  return sculpt(handmade(shape, { amount, bounds, dents: 3 }), bounds, {
    detail,
  });
}

export function clayBall() {
  return sculptClay(
    sd.sphere(0, 0, 0, 1),
    [-1.2, -1.2, -1.2, 1.2, 1.2, 1.2],
    9,
    0.045
  );
}
