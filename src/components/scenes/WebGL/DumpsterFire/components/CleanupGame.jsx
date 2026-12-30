import React, { memo, useCallback, useEffect, useMemo, useRef } from 'react';

import { useThree } from '@react-three/fiber';
import { useAfterPhysicsStep } from '@react-three/rapier';

import { Quaternion, Vector3 } from 'three';

import { layoutTrash } from '@modules/dumpsterFire';
import { createPropAsset, createTrashAsset } from '@modules/trashCatalog';

import { playArcadeSound } from '../hooks/useArcade';
import useGame from '../hooks/useGame';
import useThrowWhooshAudio from '../hooks/useThrowWhooshAudio';
import { SCENE_ROOT_POSITION } from '../utils/sceneData';
import BlobShadows from './BlobShadows';
import { emitHitBurst } from './HitStars';

const [rootX, rootY, rootZ] = SCENE_ROOT_POSITION;
const workQuat = new Quaternion();

const spots = [
  [-2.85, 0.45],
  [1.05, 2.2],
  [2.95, 0.35],
  [-1, 2.2],
  [2.6, 2.55],
  [-3.1, -1.6],
  [-2.65, 2.55],
  [3.1, -1.6],
  [-4.35, 1.4],
  [4.35, 1.4],
  [-0.94, 4],
  [0.94, 4],
];

function pickups(mode, seed) {
  if (mode.waves)
    return spots.map(([x, z], i) => {
      const item = createTrashAsset(mode.pool[i % mode.pool.length]);
      return {
        ...item,
        x,
        y: 0.06,
        z,
        rotation: [0, x, 0],
        scale: item.scale * (i % mode.pool.length >= 5 ? 2.8 : 1.2),
      };
    });
  const { fixed, dynamic } = layoutTrash({
    trashLayout: 'rolled',
    trashSeed: seed,
    trashFixed: 28,
    trashLoose: 16,
    trashBags: 2,
    trashStacks: 1,
    trashHuddle: 0.6,
    trashSpread: 1,
    dumpsterContents: 'empty',
  });
  return [
    ...fixed.map((piece) => createPropAsset(piece.key, piece)),
    ...dynamic.map((piece) => createTrashAsset(piece.key, piece)),
  ].map((item) => {
    const [x, y, z] = item.position;
    return { ...item, x, y, z };
  });
}

function animate(pieces, index) {
  const piece = pieces[index];
  const { object, x, z, phase } = piece;
  if (!object || phase === 'idle' || phase === 'gone') return;
  const tossing = phase === 'toss';
  piece.t += 1 / (tossing ? 42 : 34);
  const t = Math.min(1, piece.t);
  object.visible = true;
  if (tossing) {
    object.position.set(
      x * (1 - t),
      piece.height * (1 - t) + 1.05 * t + 11 * t * (1 - t),
      z * (1 - t)
    );
    object.rotation.x = -Math.PI * 2 * t;
    if (t === 1) {
      piece.phase = 'gone';
      piece.special = false;
      if (piece.halo) piece.halo.visible = false;
      object.visible = false;
    }
  } else {
    object.position.set(x, piece.y + 3.8 * (1 - t * t), z);
    object.rotation.set(...piece.rotation);
    if (t === 1) piece.phase = 'idle';
  }
}

function launchPiece(piece) {
  // eslint-disable-next-line no-param-reassign
  piece.phase = 'toss';
  // eslint-disable-next-line no-param-reassign
  piece.height = piece.object.position.y;
  // eslint-disable-next-line no-param-reassign
  piece.t = 0;
  // eslint-disable-next-line no-param-reassign
  piece.special = false;
  if (piece.halo) {
    // eslint-disable-next-line no-param-reassign
    piece.halo.visible = false;
  }
}

export default memo(function CleanupGame({ mode, whoosh }) {
  const { gl, camera } = useThree();
  const play = useThrowWhooshAudio();
  const round = useGame((s) => s.round);
  const pieces = useMemo(
    () =>
      pickups(mode, round).map((spot, i) => ({
        ...spot,
        phase: mode.waves && i >= mode.initial ? 'gone' : 'drop',
        special: false,
        t: 0,
      })),
    [mode, round]
  );
  const clock = useRef({ ticks: 0, next: mode.interval, spawns: 0 });
  const streakRef = useRef({ count: 0, lastAt: 0 });
  const point = useMemo(() => new Vector3(), []);

  useEffect(() => {
    const canvas = gl.domElement;
    function toss(event) {
      const { menu, finished, countdown } = useGame.getState();
      if (
        menu ||
        finished ||
        typeof countdown === 'number' ||
        event.button !== 0
      )
        return;
      const rect = canvas.getBoundingClientRect();
      let nearest = null;
      let best = Math.max(30, Math.min(rect.width, rect.height) * 0.08);
      pieces.forEach((piece) => {
        if (
          !piece.object?.visible ||
          (piece.phase !== 'drop' && piece.phase !== 'idle')
        )
          return;
        piece.object.getWorldPosition(point);
        point.y += mode.waves ? 0.3 : 0.08;
        point.project(camera);
        const distance = Math.hypot(
          ((point.x + 1) * rect.width) / 2 + rect.left - event.clientX,
          ((1 - point.y) * rect.height) / 2 + rect.top - event.clientY
        );
        if (distance < best) {
          nearest = piece;
          best = distance;
        }
      });
      if (nearest) {
        const wasSpecial = nearest.special;
        const originX = nearest.object.position.x;
        const originY = nearest.object.position.y;
        const originZ = nearest.object.position.z;
        launchPiece(nearest);
        play(whoosh);

        if (wasSpecial) {
          // Golden Bomb Bag shockwave: auto-launch up to 2 nearest active items.
          const neighbors = pieces
            .filter(
              (other) =>
                other !== nearest &&
                other.object?.visible &&
                (other.phase === 'idle' || other.phase === 'drop')
            )
            .sort(
              (a, b) =>
                Math.hypot(a.x - originX, a.z - originZ) -
                Math.hypot(b.x - originX, b.z - originZ)
            )
            .slice(0, 2);

          neighbors.forEach((other) => {
            launchPiece(other);
            emitHitBurst(
              rootX + other.object.position.x,
              rootY + other.object.position.y + 0.35,
              rootZ + other.object.position.z,
              { color: '#ffda39', count: 5, speed: 3.8 }
            );
          });

          emitHitBurst(
            rootX + originX,
            rootY + originY + 0.4,
            rootZ + originZ,
            {
              color: '#ffda39',
              count: 12,
              speed: 5.5,
              rumble: true,
            }
          );
          playArcadeSound('go');
          useGame.setState({
            callout: {
              text: `MEGA CLEAR! +${1 + neighbors.length}`,
              id: `bomb-${performance.now()}`,
            },
          });
          return;
        }

        emitHitBurst(rootX + originX, rootY + originY + 0.3, rootZ + originZ, {
          color: '#63f2fc',
          count: 5,
          speed: 3.4,
        });

        // Rapid-tap combo streak callouts.
        const now = performance.now();
        const streak = streakRef.current;
        streak.count = now - streak.lastAt < 1450 ? streak.count + 1 : 1;
        streak.lastAt = now;
        if (streak.count === 3) {
          useGame.setState({
            callout: { text: '×3 STREAK!', id: `s-${now}` },
          });
        } else if (streak.count === 5) {
          useGame.setState({
            callout: { text: '×5 ON FIRE!', id: `s-${now}` },
          });
        } else if (streak.count >= 8 && streak.count % 3 === 2) {
          useGame.setState({
            callout: { text: `×${streak.count} FILTHY!`, id: `s-${now}` },
          });
        }
      }
    }
    canvas.addEventListener('pointerdown', toss);
    return () => canvas.removeEventListener('pointerdown', toss);
  }, [mode, camera, gl, pieces, play, point, whoosh]);

  useAfterPhysicsStep(() => {
    const state = useGame.getState();
    if (state.finished || state.menu) return;
    const time = clock.current;
    time.ticks += 1;
    let load = 0;
    let { score } = state;
    for (let i = 0; i < pieces.length; i += 1) {
      const piece = pieces[i];
      const tossing = piece.phase === 'toss';
      animate(pieces, i);
      if (
        piece.marker &&
        piece.phase === 'idle' &&
        pieces.length - score <= 8 &&
        !piece.marker.visible
      ) {
        piece.marker.visible = true;
        piece.marker.quaternion.copy(piece.object.quaternion).invert();
        piece.marker.position
          .set(0, 0.52, 0)
          .applyQuaternion(piece.marker.quaternion);
        piece.marker.rotateX(Math.PI);
      }
      if (piece.marker?.visible && piece.phase === 'idle') {
        const bob = 0.54 + Math.sin(time.ticks * 0.14 + i) * 0.09;
        workQuat.copy(piece.object.quaternion).invert();
        piece.marker.position.set(0, bob, 0).applyQuaternion(workQuat);
        piece.marker.rotateY(0.08);
      }
      if (piece.halo?.visible) {
        piece.halo.rotation.z = time.ticks * 0.08;
        const pulse = 1 + Math.sin(time.ticks * 0.2) * 0.12;
        piece.halo.scale.set(pulse, pulse, 1);
      }
      if (tossing && piece.marker) piece.marker.visible = false;
      if (tossing && piece.phase === 'gone') {
        score += 1;
        emitHitBurst(rootX, rootY + 1.65, rootZ, {
          color: '#ffda39',
          count: 7,
          speed: 4.5,
          rumble: true,
        });
      }
      if (piece.phase === 'drop' || piece.phase === 'idle') load += 1;
    }
    if (mode.waves && time.ticks >= time.next) {
      const offset = Math.floor(Math.random() * pieces.length);
      for (let i = 0; i < pieces.length; i += 1) {
        const piece = pieces[(offset + i) % pieces.length];
        if (piece.phase === 'gone') {
          time.spawns += 1;
          piece.phase = 'drop';
          piece.t = 0;
          const makeSpecial = time.spawns % 5 === 0 && load >= 2;
          piece.special = makeSpecial;
          if (piece.halo) piece.halo.visible = makeSpecial;
          load += 1;
          break;
        }
      }
      time.next =
        time.ticks +
        Math.max(
          mode.minimum,
          Math.round(mode.interval * Math.exp(-time.ticks / 1350))
        );
    }
    const seconds = mode.waves ? Math.floor(time.ticks / 60) : 0;
    const total = pieces.length;
    const finished = mode.waves
      ? seconds >= mode.gold ||
        (load === total && pieces.every((item) => item.phase === 'idle'))
      : score === total;
    if (
      score !== state.score ||
      load !== state.load ||
      seconds !== state.seconds ||
      finished
    ) {
      useGame.setState({ score, load, total, seconds, finished });
    }
  });

  const sampleShadows = useCallback(
    (write) => {
      for (let i = 0; i < pieces.length; i += 1) {
        const piece = pieces[i];
        if (
          piece.object?.visible &&
          (piece.phase === 'drop' || piece.phase === 'toss')
        ) {
          const { x, y, z } = piece.object.position;
          write(x, y, z, 0.72);
        }
      }
    },
    [pieces]
  );

  return (
    <group position={SCENE_ROOT_POSITION}>
      <BlobShadows capacity={24} sample={sampleShadows} />
      {pieces.map((piece, index) => {
        const { Component, scale, x, z } = piece;
        return (
          <group
            key={`${x}-${piece.y}-${z}`}
            ref={(object) => {
              pieces[index].object = object;
            }}
            visible={false}
            position={[x, 0, z]}
          >
            <group scale={scale}>
              <Component />
            </group>
            {mode.waves && (
              <mesh
                ref={(object) => {
                  pieces[index].halo = object;
                }}
                visible={false}
                position={[0, 0.28, 0]}
                rotation={[-Math.PI / 2, 0, 0]}
                renderOrder={4}
              >
                <ringGeometry args={[0.38, 0.56, 12]} />
                <meshBasicMaterial
                  color="#ffda39"
                  side={2}
                  transparent
                  opacity={0.92}
                  toneMapped={false}
                />
              </mesh>
            )}
            {!mode.waves && (
              <mesh
                ref={(object) => {
                  pieces[index].marker = object;
                }}
                visible={false}
                renderOrder={5}
              >
                <coneGeometry args={[0.105, 0.23, 5]} />
                <meshBasicMaterial
                  color="#ffdf26"
                  depthTest={false}
                  transparent
                  toneMapped={false}
                />
              </mesh>
            )}
          </group>
        );
      })}
    </group>
  );
});
