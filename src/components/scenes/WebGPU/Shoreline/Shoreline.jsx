import React, { memo } from 'react';

import AudioToggleOverlay from '@app/scaffold/overlay/components/AudioToggleOverlay';
import useLoopedSceneAudio from '@hooks/useLoopedSceneAudio';
import useSceneBackdrop from '@hooks/useSceneBackdrop';
import { CameraRig } from '@modules/cameraRig';
import { LightingRig } from '@modules/lightingRig';

import GrainField from './components/GrainField';
import useSceneControls from './hooks/useSceneControls';

function Shoreline() {
  const config = useSceneControls();
  useLoopedSceneAudio('shoreline.mp3');

  useSceneBackdrop({
    color: config.backgroundColor,
    fogFar: config.fogFar,
    fogNear: config.fogNear,
  });

  return (
    <>
      <CameraRig camera={config.camera} />
      <LightingRig lighting={config.lighting} />
      <GrainField config={config} />
      <AudioToggleOverlay />
    </>
  );
}

export default memo(Shoreline);
