import React, { useCallback } from 'react';

import { Environment } from '@react-three/drei';

import { CameraRig } from '@modules/cameraRig';
import { ClaySet, SidewalkGround } from '@modules/dumpsterFireRender';

import useGame from '../hooks/useGame';
import useTrashBlasterStore from '../hooks/useTrashBlasterStore';
import { BACKGROUND, FOG_RANGE, LIGHTING } from '../utils/sceneData';
import ArcadeSky from './ArcadeSky';
import N64Post from './N64Post';

const N64_FOG = Object.freeze({
  color: '#634b80',
  near: 12,
  far: 42,
});

const DEFAULT_SCENE_ENVIRONMENT = Object.freeze({
  backgroundColor: BACKGROUND,
  fogColor: BACKGROUND,
  fogNear: FOG_RANGE[0],
  fogFar: FOG_RANGE[1],
  ambientIntensity: LIGHTING.ambientIntensity,
  directionalIntensity: LIGHTING.directionalIntensity,
  envMapIntensity: 1.0,
});

const DUMPSTER_FIRE_OPERATOR_INPUT_OPTIONS = Object.freeze({
  gamepadMapping: Object.freeze({
    moveUpButton: 7,
    moveDownButton: 6,
    zoomInButton: 4,
    zoomOutButton: 5,
    boostButtons: Object.freeze([2]),
  }),
});

export default function SceneEnvironment({
  camera,
  cameraApiRef = null,
  sceneEnvironment,
  clayLook,
  sidewalkGroundConfig,
  n64Look = false,
}) {
  const isPointerInteractionActive = useTrashBlasterStore(
    (s) => s.isPointerInteractionActive
  );
  const arcade = useGame((s) => !!s.mode || s.intro) || n64Look;
  const playing = useGame((s) => Boolean(s.mode || s.menu));
  const clearTrash = useTrashBlasterStore((s) => s.clearTrash);
  const fireTrash = useTrashBlasterStore((s) => s.fireTrash);
  const config = {
    ...DEFAULT_SCENE_ENVIRONMENT,
    ...sceneEnvironment,
  };
  const fogNear = Math.min(config.fogNear, config.fogFar);
  const fogFar = Math.max(config.fogNear, config.fogFar);
  const orbitAutoFitFrame =
    camera?.fixed?.shots?.[camera?.fixed?.activeShot] ?? null;
  const shouldBlockPointerLook = useCallback(() => {
    return useTrashBlasterStore.getState().isPointerInteractionActive;
  }, []);

  return (
    <>
      <CameraRig
        actions={{
          action1: fireTrash,
          action2: playing ? undefined : clearTrash,
        }}
        apiRef={cameraApiRef}
        camera={camera}
        orbitAutoFitFrame={orbitAutoFitFrame}
        operatorInputOptions={DUMPSTER_FIRE_OPERATOR_INPUT_OPTIONS}
        orbitInteractionEnabled={!isPointerInteractionActive}
        shouldBlockPointerLook={shouldBlockPointerLook}
      />

      {arcade ? (
        <>
          <ArcadeSky />
          <fog attach="fog" args={[N64_FOG.color, N64_FOG.near, N64_FOG.far]} />
          <hemisphereLight args={['#ffd5a3', '#2b2e63', 0.85]} />
        </>
      ) : (
        <>
          <color attach="background" args={[config.backgroundColor]} />
          <fog attach="fog" args={[config.fogColor, fogNear, fogFar]} />
        </>
      )}

      <ambientLight intensity={arcade ? 0.35 : config.ambientIntensity} />
      <directionalLight
        position={LIGHTING.directionalPosition}
        color={arcade ? '#fff0d6' : '#ffffff'}
        intensity={
          arcade
            ? Math.max(config.directionalIntensity, 1.35)
            : config.directionalIntensity
        }
      />

      <ClaySet enabled={clayLook}>
        <SidewalkGround config={sidewalkGroundConfig} />
      </ClaySet>

      <Environment
        preset="city"
        environmentIntensity={arcade ? 0.22 : config.envMapIntensity}
      />

      {arcade && <N64Post />}
    </>
  );
}
