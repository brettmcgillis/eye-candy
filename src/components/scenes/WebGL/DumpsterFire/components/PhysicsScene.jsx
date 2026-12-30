import React, { useCallback, useMemo, useRef } from 'react';

import { CuboidCollider, Physics, RigidBody } from '@react-three/rapier';

import { ClaySet } from '@modules/dumpsterFireRender';

import useGame from '../hooks/useGame';
import {
  DECOR_RUG,
  DECOR_RUG_COLLIDER_POSITION,
  FLOOR_COLLIDER_HALF_EXTENTS,
  FLOOR_COLLIDER_POSITION,
  GROUND_Y,
  SCENE_ROOT_POSITION,
  SIDEWALK_TILE_SIZE,
  buildSceneItems,
} from '../utils/sceneData';
import { getSceneItemKey } from '../utils/sceneUtils';
import CleanupGame from './CleanupGame';
import DumpsterBrickWall from './DumpsterBrickWall';
import HitStars, { emitHitBurst } from './HitStars';
import LidSlamGame from './LidSlamGame';
import { DynamicSceneAsset, FixedSceneAsset } from './SceneAssetRigidBody';
import TowerGame from './TowerGame';
import TrashBlaster from './TrashBlaster';
import TrickShots from './TrickShots';
import WallScore from './WallScore';

const SIDEWALK_COLLIDER_HALF_HEIGHT = 0.25;

// Mirrors SidewalkGround's tiling so the collider covers exactly the paved
// footprint. A 90deg/270deg rotation swaps the width/depth spans.
function getSidewalkColliderShape(config) {
  if (!config?.enabled) {
    return null;
  }

  const position = config.position ?? {};
  const length = config.length ?? 0;
  const rows = Math.max(1, Math.round(config.rows ?? 1));
  const columns = Math.max(1, Math.round(length / SIDEWALK_TILE_SIZE.width));

  let spanX = columns * SIDEWALK_TILE_SIZE.width;
  let spanZ = rows * SIDEWALK_TILE_SIZE.depth;

  if (config.rotationDeg === 90 || config.rotationDeg === 270) {
    [spanX, spanZ] = [spanZ, spanX];
  }

  const topY = position.y ?? GROUND_Y;

  return {
    halfExtents: [spanX / 2, SIDEWALK_COLLIDER_HALF_HEIGHT, spanZ / 2],
    position: [
      position.x ?? 0,
      topY - SIDEWALK_COLLIDER_HALF_HEIGHT,
      position.z ?? 0,
    ],
  };
}

function SceneComposition({
  brickWallConfig,
  dumpsterConfig,
  generation,
  onTrashCollision,
  igniteOnHit,
  onIgnite,
}) {
  const items = useMemo(
    () => buildSceneItems(generation),
    [
      generation.carpetEnabled,
      generation.dumpsterContents,
      generation.trashBags,
      generation.trashFixed,
      generation.trashHuddle,
      generation.trashLayout,
      generation.trashLoose,
      generation.trashSeed,
      generation.trashSpread,
      generation.trashStacks,
    ]
  );

  return (
    <group position={SCENE_ROOT_POSITION}>
      <DumpsterBrickWall
        config={brickWallConfig}
        onTrashCollision={onTrashCollision}
      />

      {items.fixed.map((item) => {
        const sceneItem =
          item.key === 'dumpster'
            ? {
                ...item,
                componentProps: {
                  ...item.componentProps,
                  leftLidRotation:
                    dumpsterConfig?.leftLidRotation ??
                    item.componentProps?.leftLidRotation,
                  rightLidRotation:
                    dumpsterConfig?.rightLidRotation ??
                    item.componentProps?.rightLidRotation,
                },
              }
            : item;
        const { PhysicsComponent } = sceneItem;

        if (PhysicsComponent) {
          return (
            <PhysicsComponent
              key={getSceneItemKey(sceneItem)}
              item={sceneItem}
              onCollisionEnter={onTrashCollision}
              igniteOnHit={igniteOnHit}
              onIgnite={onIgnite}
            />
          );
        }

        return (
          <FixedSceneAsset
            key={getSceneItemKey(sceneItem)}
            item={sceneItem}
            onCollisionEnter={onTrashCollision}
          />
        );
      })}

      {items.dynamic.map((item) => (
        <DynamicSceneAsset
          key={getSceneItemKey(item)}
          item={item}
          onCollisionEnter={onTrashCollision}
        />
      ))}
    </group>
  );
}

const PhysicsScene = React.memo(function PhysicsScene({
  brickWallConfig,
  dumpsterConfig,
  generation,
  sidewalkGroundConfig,
  mode,
  debug = true,
  onTrashCollision,
  shotConfig,
  igniteOnHit,
  onIgnite,
}) {
  const paused = useGame(
    (s) => (s.menu && !s.intro) || s.finished || typeof s.countdown === 'number'
  );
  const sidewalkCollider = getSidewalkColliderShape(sidewalkGroundConfig);

  const clayRef = useRef(null);
  const handleCollision = useCallback(
    (payload) => {
      clayRef.current?.impact(payload);
      onTrashCollision?.(payload);
      if (!mode) return;
      const body = payload?.rigidBody;
      const other = payload?.other?.rigidBody;
      if (!body || !other) return;
      const isProjectile =
        body.userData?.isTrashProjectile || other.userData?.isTrashProjectile;
      if (!isProjectile) return;
      const vel = body.linvel();
      const speedSq = vel.x * vel.x + vel.y * vel.y + vel.z * vel.z;
      if (speedSq < 18) return;
      const pos = body.translation();
      const hitBrick = body.userData?.gameBrick || other.userData?.gameBrick;
      emitHitBurst(pos.x, pos.y + 0.15, pos.z, {
        color: hitBrick ? '#ffda39' : '#ff8c42',
        count: hitBrick ? 7 : 5,
        speed: hitBrick ? 4.8 : 3.6,
        rumble: hitBrick,
      });
    },
    [mode, onTrashCollision]
  );

  return (
    <Physics paused={paused} timeStep={1 / 60} interpolate debug={debug}>
      {sidewalkCollider && (
        <RigidBody type="fixed" colliders={false}>
          <CuboidCollider
            args={sidewalkCollider.halfExtents}
            position={sidewalkCollider.position}
            friction={1.4}
            restitution={0.05}
            onCollisionEnter={handleCollision}
          />
        </RigidBody>
      )}

      {!sidewalkCollider && (
        <RigidBody type="fixed" colliders={false}>
          <CuboidCollider
            args={FLOOR_COLLIDER_HALF_EXTENTS}
            position={FLOOR_COLLIDER_POSITION}
            friction={1.4}
            restitution={0.05}
            onCollisionEnter={handleCollision}
          />
        </RigidBody>
      )}

      {generation.carpetEnabled !== false && (
        <RigidBody
          type="fixed"
          colliders={false}
          position={DECOR_RUG_COLLIDER_POSITION}
          rotation={DECOR_RUG.rotation}
        >
          <CuboidCollider
            args={DECOR_RUG.colliderHalfExtents}
            friction={1.6}
            restitution={0.02}
          />
        </RigidBody>
      )}

      <ClaySet enabled={!mode && generation.clayLook}>
        <SceneComposition
          brickWallConfig={brickWallConfig}
          dumpsterConfig={dumpsterConfig}
          generation={generation}
          onTrashCollision={handleCollision}
          igniteOnHit={igniteOnHit}
          onIgnite={onIgnite}
        />
      </ClaySet>
      {mode && <HitStars />}
      {mode?.lineup && <WallScore />}
      {mode?.challenges && (
        <TrickShots
          challenges={mode.challenges}
          whoosh={shotConfig.whooshEnabled}
          onCollision={handleCollision}
        />
      )}
      {mode?.cleanup && (
        <CleanupGame mode={mode} whoosh={shotConfig.whooshEnabled} />
      )}
      {mode?.tower && (
        <TowerGame
          mode={mode}
          whoosh={shotConfig.whooshEnabled}
          onCollision={handleCollision}
        />
      )}
      {mode?.lids && (
        <LidSlamGame mode={mode} whoosh={shotConfig.whooshEnabled} />
      )}
      {!mode?.cleanup && !mode?.challenges && !mode?.tower && !mode?.lids && (
        <ClaySet enabled={!mode && generation.clayLook}>
          <TrashBlaster
            clayRef={clayRef}
            malleable={!mode && generation.malleableClay}
            deformColliders={generation.deformColliders}
            shotConfig={shotConfig}
            onTrashCollision={handleCollision}
          />
        </ClaySet>
      )}
    </Physics>
  );
});

export default PhysicsScene;
