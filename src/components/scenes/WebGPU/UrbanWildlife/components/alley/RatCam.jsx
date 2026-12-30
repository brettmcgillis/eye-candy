import { memo, useEffect } from 'react';

import { useFrame, useThree } from '@react-three/fiber';

export const RAT_FOLLOW = { offset: [-1.1, 0.55, 0.6], lookY: 0.05 };
export const FREE = {
  minAzimuthAngle: -Infinity,
  maxAzimuthAngle: Infinity,
  minPolarAngle: 0,
  maxPolarAngle: Math.PI,
  minDistance: 0,
  maxDistance: Infinity,
};

function RatCam({ rats, route }) {
  const camera = useThree((s) => s.camera);
  const controls = useThree((s) => s.controls);

  useEffect(() => {
    if (!controls) return undefined;
    const saved = Object.fromEntries(
      Object.keys(FREE).map((k) => [k, controls[k]])
    );
    Object.assign(controls, FREE, { enabled: false });
    return () => Object.assign(controls, saved, { enabled: true });
  }, [controls]);

  useFrame(() => {
    const rat = rats.current[route];
    if (!rat || !controls) return;
    const p = rat.position;
    const { offset, lookY } = RAT_FOLLOW;
    camera.position.set(p.x + offset[0], offset[1], p.z + offset[2]);
    controls.target.set(p.x, lookY, p.z);
    controls.update();
  });

  return null;
}

export default memo(RatCam);
