import React, { memo, useMemo } from 'react';

import * as THREE from 'three/webgpu';

import FakeBird from '@elements/FakeBird/FakeBird';

import { WORLD_SCALE, getAnchor, toWorld } from '../../utils/story/shots';
import { isOutdoor } from '../../utils/story/steps';

const DUMPSTER = [3.5, -26.8];
const LED_SIZE = 0.05;

const facing = ([x, , z], [tx, tz]) => Math.atan2(tx - x, tz - z);

const SIGN = { position: [-4.2, 6.13, -6.45], size: 0.9, yaw: 0 };

const WALL_SPOT = [5.8, 2.195, -29.74];
const WALL = {
  camRot: { x: 0.33, y: 0, z: 0 },
  position: WALL_SPOT,
  size: 0.8,
  sweepRange: 0.12,
  yaw: facing(WALL_SPOT, DUMPSTER),
};

const Bird = memo(function Bird({ anchor, perch, phase }) {
  const { camRot, position, size, sweepRange, yaw } = perch;
  const place = useMemo(
    () => toWorld(new THREE.Vector3(), position, anchor).toArray(),
    [anchor, position]
  );
  return (
    <FakeBird
      camRot={camRot}
      ledSize={LED_SIZE}
      phase={phase}
      position={place}
      rotation={[0, yaw, 0]}
      scale={size * WORLD_SCALE}
      sweepRange={sweepRange}
    />
  );
});

const Birds = memo(function Birds({ moment, walking }) {
  if (!isOutdoor(moment.look)) return null;
  const anchor = getAnchor(moment.look);
  return (
    <>
      <Bird anchor={anchor} perch={SIGN} phase={0} />
      {walking ? <Bird anchor={anchor} perch={WALL} phase={3} /> : null}
    </>
  );
});

export default Birds;
