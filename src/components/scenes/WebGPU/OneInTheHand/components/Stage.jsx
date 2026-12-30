import React, { memo, useMemo, useRef } from 'react';

import * as THREE from 'three';

import Atmosphere from './Atmosphere';
import Bird from './Bird';
import Branch from './Branch';
import PostProcessing from './PostProcessing';
import SceneSkeleton from './Skeleton';

// Pure drei-free R3F stage mounted by both the browser scene and the headless
// social-video capture script so live and recorded visuals stay identical.
function Stage({ config }) {
  const anchorsRef = useRef({
    chestPos: new THREE.Vector3(0, 1.32, 0),
    chestQuat: new THREE.Quaternion(),
    fingerPos: new THREE.Vector3(-0.07, 1.47, 0.47),
    ready: false,
  });

  const skeletonPosition = useMemo(
    () => [
      config.skeletonPosition.x,
      config.skeletonPosition.y,
      config.skeletonPosition.z,
    ],
    [
      config.skeletonPosition.x,
      config.skeletonPosition.y,
      config.skeletonPosition.z,
    ]
  );
  const skeletonRotation = useMemo(
    () => [
      config.skeletonRotation.x,
      config.skeletonRotation.y,
      config.skeletonRotation.z,
    ],
    [
      config.skeletonRotation.x,
      config.skeletonRotation.y,
      config.skeletonRotation.z,
    ]
  );

  const branchPosition = useMemo(
    () => [
      config.branchPosition.x,
      config.branchPosition.y,
      config.branchPosition.z,
    ],
    [config.branchPosition.x, config.branchPosition.y, config.branchPosition.z]
  );
  const branchRotation = useMemo(
    () => [
      config.branchRotation.x,
      config.branchRotation.y,
      config.branchRotation.z,
    ],
    [config.branchRotation.x, config.branchRotation.y, config.branchRotation.z]
  );
  const branchScale = useMemo(
    () => [config.branchScale.x, config.branchScale.y, config.branchScale.z],
    [config.branchScale.x, config.branchScale.y, config.branchScale.z]
  );

  const bird1Position = useMemo(
    () => [
      config.bird1Position.x,
      config.bird1Position.y,
      config.bird1Position.z,
    ],
    [config.bird1Position.x, config.bird1Position.y, config.bird1Position.z]
  );
  const bird1Rotation = useMemo(
    () => [
      config.bird1Rotation.x,
      config.bird1Rotation.y,
      config.bird1Rotation.z,
    ],
    [config.bird1Rotation.x, config.bird1Rotation.y, config.bird1Rotation.z]
  );

  const bird2Position = useMemo(
    () => [
      config.bird2Position.x,
      config.bird2Position.y,
      config.bird2Position.z,
    ],
    [config.bird2Position.x, config.bird2Position.y, config.bird2Position.z]
  );
  const bird2Rotation = useMemo(
    () => [
      config.bird2Rotation.x,
      config.bird2Rotation.y,
      config.bird2Rotation.z,
    ],
    [config.bird2Rotation.x, config.bird2Rotation.y, config.bird2Rotation.z]
  );

  return (
    <>
      <Atmosphere
        backdropTopColor={config.backdropTopColor}
        backgroundColor={config.backgroundColor}
        dustColor={config.dustColor}
        dustOpacity={config.dustOpacity}
        dustVisible={config.dustVisible}
        envIntensity={config.envIntensity}
        envRotation={config.envRotation}
        fogColor={config.fogColor}
        fogFar={config.fogFar}
        fogNear={config.fogNear}
      />
      <SceneSkeleton
        anchorsRef={anchorsRef}
        boneRoughness={config.boneRoughness}
        boneTint={config.boneTint}
        motionScale={config.skeletonMotion}
        pose={config.skeletonPose}
        position={skeletonPosition}
        rotation={skeletonRotation}
        scale={config.skeletonScale}
      />
      <Branch
        anchorsRef={anchorsRef}
        attachToChest
        barkColor={config.branchColor}
        position={branchPosition}
        rotation={branchRotation}
        scale={branchScale}
      />
      <Bird
        anchor={config.bird1Anchor}
        anchorsRef={anchorsRef}
        animationName={config.bird1Clip}
        animationSpeed={config.bird1Speed}
        color={config.bird1Color}
        model={config.bird1Model}
        phaseOffset={0}
        position={bird1Position}
        rotation={bird1Rotation}
        scale={config.bird1Scale}
      />
      <Bird
        anchor={config.bird2Anchor}
        anchorsRef={anchorsRef}
        animationName={config.bird2Clip}
        animationSpeed={config.bird2Speed}
        color={config.bird2Color}
        model={config.bird2Model}
        phaseOffset={2.7}
        position={bird2Position}
        rotation={bird2Rotation}
        scale={config.bird2Scale}
      />
      <PostProcessing
        ao={config.postAO}
        bloom={config.postBloom}
        enabled={config.postEnabled}
        grain={config.postGrain}
        vignette={config.postVignette}
      />
    </>
  );
}

export default memo(Stage);
