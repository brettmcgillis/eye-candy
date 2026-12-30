import React, { memo, useMemo } from 'react';

import {
  CardboardBox,
  CardboardFlat,
  CardboardLeaning,
} from '@elements/Cardboard/Cardboard';
import Dumpster from '@elements/Dumpster/Dumpster';
import ManholeCover from '@elements/ManholeCover/ManholeCover';

import ratRoutes from '../../utils/alley/ratRoutes';
import AlleyRats from './AlleyRats';
import ChainLinkFence from './ChainLinkFence';
import Drainpipe from './Drainpipe';

const RAT_SCALE = 0.1;
const RAT_SPEED = 1.1;

function AlleyProps({
  leftX,
  rightX,
  wallHeight,
  fenceZ,
  gateAngle,
  dumpsterZ,
  dumpsterRotY,
  lidLeft,
  lidRight,
  rats,
  splashes,
}) {
  const routes = useMemo(
    () => ratRoutes({ leftX, rightX, dumpsterZ }),
    [leftX, rightX, dumpsterZ]
  );
  return (
    <group>
      <Dumpster
        position={[rightX - 0.75, 0, dumpsterZ]}
        rotation={[0, dumpsterRotY, 0]}
        leftLidRotation={lidLeft}
        rightLidRotation={lidRight}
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
      <AlleyRats
        routes={routes}
        scale={RAT_SCALE}
        speed={RAT_SPEED}
        registry={rats}
        splashes={splashes}
      />
      <ManholeCover position={[1.2, -0.002, -4.4]} scale={0.65} />
      <ChainLinkFence
        leftX={leftX}
        rightX={rightX}
        z={fenceZ}
        gateAngle={gateAngle}
      />
      <Drainpipe wallX={leftX} z={2.2} height={wallHeight} />
    </group>
  );
}

export default memo(AlleyProps);
