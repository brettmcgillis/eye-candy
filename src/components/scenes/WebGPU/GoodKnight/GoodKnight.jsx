import React, { useMemo } from 'react';

import { Physics } from '@react-three/rapier';

import useSceneBackdrop from '@hooks/useSceneBackdrop';
import { CameraRig } from '@modules/cameraRig';
import { LightingRig } from '@modules/lightingRig';

import Grass from './components/Grass';
import Ground from './components/Ground';
import Knight from './components/Knight';
import Meadow from './components/Meadow';
import Oak from './components/Oak';
import Reflections from './components/Reflections';
import Stump from './components/Stump';
import useSceneControls from './hooks/useSceneControls';
import useStory from './hooks/useStory';
import { POSES } from './presets/poses';
import { createPressers } from './utils/press';

const OAK = { position: [0, 0, -1.45], radius: 0.43 };
const NO_AVOID = [];

// A knight run through by every sword in the armory, left where he fell.
// The corpse is a Rapier ragdoll placed in a baked pose: click to grab and
// throw him, or switch Click To to Stab and add to the collection.
function GoodKnight() {
  const config = useSceneControls();
  const phase = useStory(config);
  const tableau = config.mood !== 'original';
  const pressers = useMemo(createPressers, []);
  const stump = POSES[config.pose].stump ?? (config.tree ? OAK : null);
  const Trunk = config.tree ? Oak : Stump;

  useSceneBackdrop({
    color: config.skyColor,
    fogFar: config.fogFar,
    fogNear: config.fogNear,
  });

  const avoid = useMemo(
    () =>
      stump
        ? [
            {
              r: stump.radius * 1.15,
              x: stump.position[0],
              z: stump.position[2],
            },
          ]
        : NO_AVOID,
    [stump]
  );

  return (
    <>
      <CameraRig apiRef={config.cameraApiRef} camera={config.camera} />
      {tableau && (
        <Meadow phase={phase} mood={config.mood} sky={config.skyColor} />
      )}
      {tableau && <Reflections mood={config.mood} />}
      <LightingRig lighting={config.lighting} />

      <Physics timeStep={1 / 60} debug={config.physicsDebug}>
        <Ground
          color={config.groundColor}
          radius={tableau ? 24 : config.groundRadius}
        />
        {stump && (
          <Trunk
            barkColor={config.stumpBarkColor}
            height={stump.height}
            position={stump.position}
            radius={stump.radius}
            woodColor={config.stumpWoodColor}
            weathered={tableau}
          />
        )}
        <Knight
          tableau={tableau}
          ivy={config.ivy}
          phase={phase}
          apiRef={config.knightApiRef}
          clickAction={config.clickAction}
          grabFollow={config.grabFollow}
          gripGuardOffset={config.gripGuardOffset}
          gripPalmOffset={config.gripPalmOffset}
          handSwordDrop={config.handSwordDrop}
          handSwordDropThreshold={config.handSwordDropThreshold}
          pose={config.pose}
          pressers={pressers}
          ragdollDamping={config.ragdollDamping}
          ragdollEnabled={config.ragdollEnabled}
          ragdollLinearDamping={config.ragdollLinearDamping}
          ragdollFriction={config.ragdollFriction}
          stabImpulse={config.stabImpulse}
          swordColliders={config.swordColliders}
          swordCount={config.swordCount}
          swordHeightMax={config.swordHeightMax}
          swordHeightMin={config.swordHeightMin}
          swordPierceMax={config.swordPierceMax}
          swordPierceMin={config.swordPierceMin}
          swordSeed={config.swordSeed}
          swordSpread={config.swordSpread}
          swordWidth={config.swordWidth}
        />
      </Physics>

      <Grass
        phase={phase}
        tableau={tableau}
        avoid={avoid}
        count={config.grassCount}
        height={config.grassHeight}
        pressers={pressers}
        pressReach={config.grassPressReach}
        radius={config.groundRadius}
        rootColor={config.grassRootColor}
        tipColor={config.grassTipColor}
        width={config.grassWidth}
        windSpeed={config.windSpeed}
        windStrength={config.windStrength}
      />
    </>
  );
}

export default React.memo(GoodKnight);
