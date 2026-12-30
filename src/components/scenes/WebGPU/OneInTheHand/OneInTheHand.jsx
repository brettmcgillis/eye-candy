import React, { memo } from 'react';

import { CameraRig } from '@modules/cameraRig';
import { LightingRig } from '@modules/lightingRig';

import CameraMotion from './components/CameraMotion';
import Stage from './components/Stage';
import useSceneControls from './hooks/useSceneControls';

function OneInTheHand() {
  const config = useSceneControls();

  return (
    <>
      <CameraRig apiRef={config.cameraApiRef} camera={config.camera} />
      <CameraMotion
        azimuthDeg={config.cameraSwayAzimuth}
        breatheDepth={config.cameraSwayDepth}
        cameraKey={config.cameraControlsKey}
        elevationDeg={config.cameraSwayElevation}
        enabled={config.cameraSwayEnabled && config.cameraMode === 'orbit'}
        period={config.cameraSwayPeriod}
      />
      <LightingRig lighting={config.lighting} />
      <Stage config={config} />
    </>
  );
}

export default memo(OneInTheHand);
