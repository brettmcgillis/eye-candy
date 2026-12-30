import React, { memo, useCallback, useEffect, useMemo, useRef } from 'react';

import { useFrame, useThree } from '@react-three/fiber';

import { createTrashAsset } from '@modules/trashCatalog';

import { playArcadeSound } from '../hooks/useArcade';
import useGame from '../hooks/useGame';
import useThrowWhooshAudio from '../hooks/useThrowWhooshAudio';
import { SCENE_ROOT_POSITION } from '../utils/sceneData';
import BlobShadows from './BlobShadows';
import { emitHitBurst } from './HitStars';

const [rootX, rootY, rootZ] = SCENE_ROOT_POSITION;
const MAX_STRIKES = 3;
const LANE_X = [-0.95, 0.95];
// Dumpster.glb lid pivot is at z=146.244 * 0.01 * scale(2) ~= 2.93m in local Y.
const RIM_Y = 2.98;
const SPAWN_Y = 7.4;

const GOOD_KEYS = [
  'garbage-bag',
  'cardboard-box-3',
  'beer-case-1',
  'bucket',
  'garbage-bag-1',
];

const POOL_CONFIGS = [
  ...GOOD_KEYS.map((key) => ({ key, hazard: false })),
  ...GOOD_KEYS.slice(0, 3).map((key) => ({ key, hazard: false })),
  { key: 'bomb-1', hazard: true },
  { key: 'bomb-2', hazard: true },
  { key: 'bomb-3', hazard: true },
  { key: 'bomb-4', hazard: true },
];

const CartoonBomb = memo(function CartoonBomb() {
  return (
    <group>
      {/* Glossy dark iron bomb body */}
      <mesh>
        <sphereGeometry args={[0.36, 12, 10]} />
        <meshStandardMaterial color="#1a1d2e" roughness={0.35} />
      </mesh>
      {/* Bold red danger equator band */}
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.35, 0.065, 8, 16]} />
        <meshBasicMaterial color="#ff2a2a" toneMapped={false} />
      </mesh>
      {/* Fuse cap */}
      <mesh position={[0, 0.36, 0]}>
        <cylinderGeometry args={[0.1, 0.13, 0.14, 8]} />
        <meshStandardMaterial color="#6e768a" />
      </mesh>
      {/* Glowing lit spark tip */}
      <mesh position={[0.06, 0.56, 0]}>
        <octahedronGeometry args={[0.15, 0]} />
        <meshBasicMaterial color="#ffda39" toneMapped={false} />
      </mesh>
      {/* Outer warning ring */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.05, 0]}>
        <ringGeometry args={[0.48, 0.62, 16]} />
        <meshBasicMaterial
          color="#ff2e2e"
          side={2}
          transparent
          opacity={0.92}
          toneMapped={false}
        />
      </mesh>
    </group>
  );
});

const GoodTrashVisual = memo(function GoodTrashVisual({ itemKey }) {
  const asset = useMemo(() => createTrashAsset(itemKey), [itemKey]);
  const { Component, scale = 1 } = asset;
  return (
    <group>
      <group scale={scale * 1.15}>
        <Component />
      </group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.05, 0]}>
        <ringGeometry args={[0.42, 0.56, 16]} />
        <meshBasicMaterial
          color="#3bff8c"
          side={2}
          transparent
          opacity={0.92}
          toneMapped={false}
        />
      </mesh>
    </group>
  );
});

const FallingSlotMesh = memo(function FallingSlotMesh({
  itemKey,
  hazard,
  onRef,
}) {
  return (
    <group ref={onRef} visible={false}>
      {hazard ? <CartoonBomb /> : <GoodTrashVisual itemKey={itemKey} />}
    </group>
  );
});

export default memo(function LidSlamGame({ mode, whoosh }) {
  const gl = useThree((s) => s.gl);
  const play = useThrowWhooshAudio();
  const leftLidOpen = useGame((s) => s.leftLidOpen);
  const rightLidOpen = useGame((s) => s.rightLidOpen);

  const slots = useMemo(
    () =>
      POOL_CONFIGS.map((cfg, index) => ({
        ...cfg,
        index,
        object: null,
        phase: 'idle', // 'idle' | 'fall' | 'bounce'
        lane: 0,
        x: 0,
        y: SPAWN_Y,
        z: 0,
        vx: 0,
        vy: 0,
        spin: 0,
      })),
    []
  );

  const simRef = useRef({
    elapsed: 0,
    spawnTimer: 0.45,
    score: 0,
    strikes: 0,
    streak: 0,
    lastSecond: 0,
  });

  const flipLid = useCallback((side) => {
    const state = useGame.getState();
    if (state.menu || state.finished || typeof state.countdown === 'number')
      return;
    state.toggleLid(side);
    playArcadeSound('select');
  }, []);

  // Left/right canvas tap or Arrow/A-D/Q-E keyboard controls.
  useEffect(() => {
    const canvas = gl.domElement;
    function onPointerDown(event) {
      if (event.button !== 0) return;
      const rect = canvas.getBoundingClientRect();
      const side =
        event.clientX - rect.left < rect.width * 0.5 ? 'left' : 'right';
      flipLid(side);
    }
    function onKeyDown(event) {
      if (event.target.closest?.('input,textarea,[contenteditable],button'))
        return;
      if (
        event.key === 'ArrowLeft' ||
        event.code === 'KeyA' ||
        event.code === 'KeyQ'
      ) {
        event.preventDefault();
        flipLid('left');
      } else if (
        event.key === 'ArrowRight' ||
        event.code === 'KeyD' ||
        event.code === 'KeyE'
      ) {
        event.preventDefault();
        flipLid('right');
      }
    }
    canvas.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [gl, flipLid]);

  useFrame((_, delta) => {
    const state = useGame.getState();
    if (state.menu || state.finished || typeof state.countdown === 'number')
      return;

    const dt = Math.min(delta, 0.05);
    const sim = simRef.current;
    sim.elapsed += dt;
    sim.spawnTimer -= dt;

    // Spawn next falling piece in left or right lane.
    if (sim.spawnTimer <= 0) {
      const wantHazard = Math.random() < mode.hazardChance;
      const startIdx = Math.floor(Math.random() * slots.length);
      for (let i = 0; i < slots.length; i += 1) {
        const slot = slots[(startIdx + i) % slots.length];
        if (slot.phase === 'idle' && slot.hazard === wantHazard) {
          const lane = Math.random() < 0.5 ? 0 : 1;
          slot.phase = 'fall';
          slot.lane = lane;
          slot.x = LANE_X[lane];
          slot.y = SPAWN_Y;
          slot.z = 0;
          slot.vx = 0;
          slot.vy = -(mode.fallSpeed + Math.random() * 0.5);
          slot.spin =
            (Math.random() < 0.5 ? -1 : 1) * (2.2 + Math.random() * 2);
          if (slot.object) {
            slot.object.visible = true;
            slot.object.position.set(slot.x, slot.y, slot.z);
          }
          break;
        }
      }
      sim.spawnTimer = mode.spawnInterval * (0.85 + Math.random() * 0.3);
    }

    let scoreChanged = false;
    let strikesChanged = false;
    let callout = null;

    for (let i = 0; i < slots.length; i += 1) {
      const slot = slots[i];
      if (slot.phase === 'fall') {
        slot.vy -= 1.2 * dt;
        slot.y += slot.vy * dt;
        if (slot.object) {
          slot.object.position.set(slot.x, slot.y, slot.z);
          slot.object.rotation.y += slot.spin * dt;
          if (!slot.hazard) slot.object.rotation.x += slot.spin * 0.35 * dt;
        }

        if (slot.y <= RIM_Y) {
          const lidOpen =
            slot.lane === 0 ? state.leftLidOpen : state.rightLidOpen;
          const worldX = rootX + slot.x;
          const worldY = rootY + RIM_Y;

          if (slot.hazard) {
            if (lidOpen) {
              // Caught a bomb in open bin -> strike!
              slot.phase = 'idle';
              if (slot.object) slot.object.visible = false;
              sim.strikes += 1;
              sim.streak = 0;
              strikesChanged = true;
              emitHitBurst(worldX, worldY, rootZ, {
                color: '#ff3b26',
                count: 12,
                speed: 5.5,
                rumble: true,
              });
              playArcadeSound('miss');
              callout = {
                text:
                  sim.strikes >= MAX_STRIKES
                    ? 'BLOWN UP!'
                    : `BOOM! ${MAX_STRIKES - sim.strikes} LEFT`,
                id: `boom-${sim.strikes}-${sim.elapsed}`,
              };
            } else {
              // Slammed lid shut on a bomb -> +2 DEFLECT!
              slot.phase = 'bounce';
              slot.vx = (slot.lane === 0 ? -1 : 1) * 4.8;
              slot.vy = 5.8;
              sim.score += 2;
              sim.streak += 1;
              scoreChanged = true;
              play(whoosh);
              emitHitBurst(worldX, worldY + 0.15, rootZ, {
                color: '#63f2fc',
                count: 10,
                speed: 5.2,
                rumble: true,
              });
              playArcadeSound('score');
              callout = {
                text: 'DEFLECT! +2',
                id: `deflect-${sim.score}-${sim.elapsed}`,
              };
            }
          } else if (lidOpen) {
            // Caught good trash in open bin -> +1!
            slot.phase = 'idle';
            if (slot.object) slot.object.visible = false;
            sim.score += 1;
            sim.streak += 1;
            scoreChanged = true;
            emitHitBurst(worldX, worldY, rootZ, {
              color: '#ffda39',
              count: 7,
              speed: 4.4,
            });
            playArcadeSound('score');
            if (sim.streak === 4) {
              callout = { text: '×4 STREAK!', id: `ls-${sim.elapsed}` };
            } else if (sim.streak === 8) {
              callout = { text: '×8 UNSTOPPABLE!', id: `ls-${sim.elapsed}` };
            }
          } else {
            // Bounced good trash off closed lid -> breaks streak.
            slot.phase = 'bounce';
            slot.vx = (slot.lane === 0 ? -1 : 1) * 3.8;
            slot.vy = 4.2;
            sim.streak = 0;
            play(whoosh);
            emitHitBurst(worldX, worldY + 0.1, rootZ, {
              color: '#aab4cc',
              count: 5,
              speed: 3.2,
            });
          }
        }
      } else if (slot.phase === 'bounce') {
        slot.vy -= 14 * dt;
        slot.x += slot.vx * dt;
        slot.y += slot.vy * dt;
        slot.z += 2.2 * dt;
        if (slot.object) {
          slot.object.position.set(slot.x, slot.y, slot.z);
          slot.object.rotation.z += slot.spin * 2.5 * dt;
        }
        if (slot.y < -1.5) {
          slot.phase = 'idle';
          if (slot.object) slot.object.visible = false;
        }
      }
    }

    const seconds = Math.floor(sim.elapsed);
    const timeUp = seconds >= mode.duration;
    const finished = timeUp || sim.strikes >= MAX_STRIKES;

    if (
      scoreChanged ||
      strikesChanged ||
      seconds !== sim.lastSecond ||
      callout ||
      finished
    ) {
      sim.lastSecond = seconds;
      useGame.setState({
        score: sim.score,
        strikes: sim.strikes,
        seconds,
        ...(callout && { callout }),
        ...(finished && { finished: true }),
      });
    }
  });

  const sampleShadows = useCallback(
    (write) => {
      for (let i = 0; i < slots.length; i += 1) {
        const slot = slots[i];
        if (slot.phase === 'fall') {
          write(slot.x, slot.y, 0, 0.78);
        }
      }
    },
    [slots]
  );

  return (
    <group position={SCENE_ROOT_POSITION}>
      <BlobShadows
        capacity={12}
        groundY={RIM_Y - 0.04}
        sample={sampleShadows}
      />

      {/* Glowing catch/shield indicators right over left & right dumpster lids */}
      {[
        { lx: LANE_X[0], open: leftLidOpen },
        { lx: LANE_X[1], open: rightLidOpen },
      ].map(({ lx, open }) => (
        <group key={lx} position={[lx, RIM_Y, 0]}>
          <mesh rotation={[-Math.PI / 2, 0, 0]} renderOrder={3}>
            <ringGeometry args={[0.56, 0.72, 18]} />
            <meshBasicMaterial
              color={open ? '#3bff8c' : '#ff5935'}
              side={2}
              transparent
              opacity={0.85}
              toneMapped={false}
            />
          </mesh>
          <mesh position={[0, 2.2, 0]} renderOrder={1}>
            <cylinderGeometry args={[0.024, 0.024, 4.4, 6]} />
            <meshBasicMaterial
              color={open ? '#3bff8c' : '#ff5935'}
              transparent
              opacity={0.28}
              toneMapped={false}
            />
          </mesh>
        </group>
      ))}

      {/* Pooled Falling Trash & Cartoon Bombs */}
      {slots.map((slot, i) => (
        <FallingSlotMesh
          key={`${slot.key}-${slot.index}`}
          itemKey={slot.key}
          hazard={slot.hazard}
          onRef={(obj) => {
            slots[i].object = obj;
          }}
        />
      ))}
    </group>
  );
});
