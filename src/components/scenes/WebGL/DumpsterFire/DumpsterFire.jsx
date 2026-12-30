import React, { useRef } from 'react';

import { ClayAmount, ClayClock } from '@modules/claymation';
import { useCollisionAudio } from '@modules/trashAudio';

import CameraLaunchKick from './components/CameraLaunchKick';
import CursorAttractor from './components/CursorAttractor';
import FireAndSmokeLayer from './components/FireAndSmokeLayer';
import ParticleSmokeLayer from './components/ParticleSmokeLayer';
import PhysicsScene from './components/PhysicsScene';
import SceneEnvironment from './components/SceneEnvironment';
import TrashBlasterOverlay from './components/TrashBlasterOverlay';
import useGameSetup from './hooks/useGameSetup';
import useSceneControls from './hooks/useSceneControls';

export default function DumpsterFire() {
  const attractorsRef = useRef([]);

  const { playCollision } = useCollisionAudio();
  const {
    mode,
    round,
    fireAndSmokeInstances,
    particleSmokeSplines,
    particleSmokeConfigs,
    showEffects,
    editSplines,
    igniteOnHit,
    igniteFire,
    showOverlay,
    overlayMode,
    physicsDebug,
    camera,
    cameraApiRef,
    cursorAttractorEnabled,
    showCursorAttractor,
    cursorAttractorMode,
    cursorAttractorStrength,
    cursorAttractorRadius,
    sceneEnvironment,
    sidewalkGroundConfig,
    brickWallConfig,
    dumpsterConfig,
    generation,
    fireLightRig,
    fireAudioConfig,
    trashShotConfig,
    setFireAndSmokePoints,
    setParticleSmokePoints,
  } = useGameSetup(useSceneControls());

  const clayLook = generation.clayLook && !mode;
  return (
    <ClayAmount.Provider value={generation.clayAmount ?? 1}>
      {clayLook && <ClayClock />}
      <SceneEnvironment
        clayLook={clayLook}
        camera={camera}
        cameraApiRef={cameraApiRef}
        sceneEnvironment={sceneEnvironment}
        sidewalkGroundConfig={sidewalkGroundConfig}
        n64Look={overlayMode === 'Games 64'}
      />
      <CameraLaunchKick
        enabled={trashShotConfig.launchKickEnabled !== false}
        strength={trashShotConfig.launchKickStrength}
        duration={trashShotConfig.launchKickDuration}
      />
      <CursorAttractor
        attractorsRef={attractorsRef}
        enabled={cursorAttractorEnabled}
        mode={cursorAttractorMode}
        radius={cursorAttractorRadius}
        strength={cursorAttractorStrength}
        visible={showCursorAttractor}
      />
      <PhysicsScene
        key={`${round ?? 0}-${clayLook}`}
        mode={mode}
        brickWallConfig={brickWallConfig}
        dumpsterConfig={dumpsterConfig}
        generation={generation}
        sidewalkGroundConfig={sidewalkGroundConfig}
        debug={physicsDebug}
        onTrashCollision={playCollision}
        shotConfig={trashShotConfig}
        igniteOnHit={igniteOnHit}
        onIgnite={igniteFire}
      />
      <ParticleSmokeLayer
        clayLook={clayLook}
        splines={particleSmokeSplines}
        splineConfigs={particleSmokeConfigs}
        showEffects={showEffects}
        editSplines={editSplines}
        setParticleSmokePoints={setParticleSmokePoints}
        attractorsRef={attractorsRef}
      />
      <FireAndSmokeLayer
        clayLook={clayLook}
        instances={fireAndSmokeInstances}
        showEffects={showEffects}
        editSplines={editSplines}
        setFireAndSmokePoints={setFireAndSmokePoints}
        attractorsRef={attractorsRef}
        attractorStrength={cursorAttractorStrength}
        attractorRadius={cursorAttractorRadius}
        fireLightRig={fireLightRig}
        fireAudioConfig={fireAudioConfig}
        igniteOnHit={igniteOnHit}
      />
      {showOverlay && <TrashBlasterOverlay overlayMode={overlayMode} />}
    </ClayAmount.Provider>
  );
}
