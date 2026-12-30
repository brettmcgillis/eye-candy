import React, {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import { useFrame, useThree } from '@react-three/fiber';
import { RigidBody, useAfterPhysicsStep } from '@react-three/rapier';

import { createTrashAsset } from '@modules/trashCatalog';

import { playArcadeSound } from '../hooks/useArcade';
import useGame from '../hooks/useGame';
import useThrowWhooshAudio from '../hooks/useThrowWhooshAudio';
import { SCENE_ROOT_POSITION } from '../utils/sceneData';
import BlobShadows from './BlobShadows';
import { emitHitBurst } from './HitStars';

const [rootX, rootY, rootZ] = SCENE_ROOT_POSITION;
const MAX_STRIKES = 3;
const CABLE_LENGTH = 1.9;
const RELOAD_SECONDS = 0.55;
const MILESTONES = [2.0, 3.0, 4.0, 5.0];

const PIECE_HALF_Y = {
  'cardboard-box-3': 0.24,
  'beer-case-1': 0.15,
  bucket: 0.24,
  'garbage-bag': 0.28,
  'garbage-bag-1': 0.3,
  'beer-bottle-1': 0.15,
  'floppy-disk': 0.04,
};

function pickItem(pool, index) {
  if (index < 2) return pool[index % Math.min(2, pool.length)];
  return pool[Math.floor(Math.random() * pool.length)];
}

const StackedPiece = memo(function StackedPiece({
  entry,
  onRegister,
  onCollision,
}) {
  const asset = useMemo(() => createTrashAsset(entry.key), [entry.key]);
  const { Component, scale = 1, mass = 0.6, colliders = 'cuboid' } = asset;
  const halfY = PIECE_HALF_Y[entry.key] ?? 0.22;

  return (
    <RigidBody
      ref={(body) => onRegister(entry.id, body, halfY)}
      position={entry.position}
      linearVelocity={entry.velocity}
      colliders={colliders}
      mass={mass}
      friction={1.65}
      restitution={0.03}
      ccd
      linearDamping={0.4}
      angularDamping={0.65}
      onCollisionEnter={onCollision}
    >
      <group scale={scale}>
        <Component />
      </group>
    </RigidBody>
  );
});

const HangingPreview = memo(function HangingPreview({ itemKey }) {
  const asset = useMemo(() => createTrashAsset(itemKey), [itemKey]);
  const { Component, scale = 1 } = asset;

  return (
    <group scale={scale}>
      <Component />
    </group>
  );
});

export default memo(function TowerGame({ mode, whoosh, onCollision }) {
  const gl = useThree((s) => s.gl);
  const play = useThrowWhooshAudio();
  const [queue, setQueue] = useState(() => ({
    current: pickItem(mode.pool, 0),
    next: pickItem(mode.pool, 1),
    count: 0,
  }));
  const queueRef = useRef(queue);
  queueRef.current = queue;
  const [dropped, setDropped] = useState([]);
  const [reloading, setReloading] = useState(false);

  const cranePivotRef = useRef(null);
  const mastRef = useRef(null);
  const beaconMatRef = useRef(null);
  const pendulumRef = useRef(null);
  const plumbRef = useRef(null);
  const peakBarRef = useRef(null);
  const igniteBarRef = useRef(null);

  const bodiesRef = useRef(new Map());
  const simRef = useRef({
    phase: 0,
    pivotY: 5.8,
    hookX: 0,
    hookY: 3.9,
    hookVx: 0,
    peakHeight: 0,
    strikes: 0,
    reloadTimer: 0,
    ticks: 0,
    nextMilestone: 0,
    ignited: false,
  });

  const maxAngle = Math.asin(Math.min(0.84, mode.swaySpan / CABLE_LENGTH));

  // Sync current/next item into HUD store on queue changes.
  useEffect(() => {
    useGame.setState({
      currentItem: queue.current,
      nextItem: queue.next,
    });
  }, [queue]);

  const registerBody = useCallback((id, body, halfY) => {
    if (body) {
      if (!bodiesRef.current.has(id)) {
        bodiesRef.current.set(id, {
          body,
          halfY,
          spilled: false,
          age: 0,
        });
      }
    } else {
      bodiesRef.current.delete(id);
    }
  }, []);

  const dropCurrent = useCallback(() => {
    const state = useGame.getState();
    const sim = simRef.current;
    if (
      state.menu ||
      state.finished ||
      typeof state.countdown === 'number' ||
      sim.reloadTimer > 0
    ) {
      return;
    }

    sim.reloadTimer = RELOAD_SECONDS;
    setReloading(true);
    play(whoosh);

    const prev = queueRef.current;
    const id = prev.count + 1;
    const nextQueue = {
      current: prev.next,
      next: pickItem(mode.pool, id + 1),
      count: id,
    };
    queueRef.current = nextQueue;
    setQueue(nextQueue);
    setDropped((list) => [
      ...list,
      {
        id,
        key: prev.current,
        position: [sim.hookX, sim.hookY, 0],
        velocity: [sim.hookVx * 0.16, -0.4, 0],
      },
    ]);
    useGame.setState({ shots: id });
  }, [mode.pool, play, whoosh]);

  // Pointer tap & Space/Enter keyboard drop controls.
  useEffect(() => {
    const canvas = gl.domElement;
    function onPointerDown(event) {
      if (event.button !== 0) return;
      dropCurrent();
    }
    function onKeyDown(event) {
      if (event.target.closest?.('input,textarea,[contenteditable],button'))
        return;
      if (event.code === 'Space' || event.key === 'Enter') {
        event.preventDefault();
        dropCurrent();
      }
    }
    canvas.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [gl, dropCurrent]);

  // Swing crane pendulum, smooth-raise pivot, and update 3D height ruler.
  useFrame((state, delta) => {
    const game = useGame.getState();
    const sim = simRef.current;
    const dt = Math.min(delta, 0.05);

    if (!game.menu && !game.finished && typeof game.countdown !== 'number') {
      sim.phase += dt * mode.swaySpeed;
      if (sim.reloadTimer > 0) {
        sim.reloadTimer = Math.max(0, sim.reloadTimer - dt);
        if (sim.reloadTimer === 0) setReloading(false);
      }
    }

    const targetPivot = Math.max(5.8, sim.peakHeight + 3.0);
    sim.pivotY += (targetPivot - sim.pivotY) * Math.min(1, dt * 3.5);

    const angle = Math.sin(sim.phase) * maxAngle;
    const angularVel = Math.cos(sim.phase) * maxAngle * mode.swaySpeed;

    sim.hookX = Math.sin(angle) * CABLE_LENGTH;
    sim.hookY = sim.pivotY - Math.cos(angle) * CABLE_LENGTH;
    sim.hookVx = Math.cos(angle) * CABLE_LENGTH * angularVel;

    if (cranePivotRef.current) {
      cranePivotRef.current.position.y = sim.pivotY;
    }
    if (mastRef.current) {
      const mastHeight = sim.pivotY + 1.2;
      mastRef.current.scale.y = mastHeight / 7.0;
    }
    if (beaconMatRef.current) {
      const blink = Math.sin(state.clock.elapsedTime * 6) > 0;
      beaconMatRef.current.color.set(blink ? '#ff2a2a' : '#5c0e0e');
    }
    if (pendulumRef.current) {
      pendulumRef.current.rotation.z = angle;
    }
    if (plumbRef.current) {
      const floorY = Math.max(0.25, sim.peakHeight);
      const span = Math.max(0.2, sim.hookY - floorY);
      plumbRef.current.position.set(sim.hookX, floorY + span * 0.5, 0);
      plumbRef.current.scale.set(1, span, 1);
      plumbRef.current.visible = sim.reloadTimer === 0 && !game.finished;
    }
    if (peakBarRef.current) {
      const h = Math.max(0.05, sim.peakHeight);
      peakBarRef.current.position.y = h;
      peakBarRef.current.visible = sim.peakHeight > 0.1;
    }
    if (igniteBarRef.current) {
      const pulse = sim.ignited
        ? 1 + Math.sin(state.clock.elapsedTime * 10) * 0.18
        : 1 + Math.sin(state.clock.elapsedTime * 3.5) * 0.05;
      igniteBarRef.current.scale.set(pulse, 1, 1);
    }
  });

  // Measure settled tower height, detect spills, and trigger ignition.
  useAfterPhysicsStep(() => {
    const state = useGame.getState();
    if (state.menu || state.finished || typeof state.countdown === 'number')
      return;

    const sim = simRef.current;
    sim.ticks += 1;
    if (sim.ticks % 6) return;

    let tallest = sim.peakHeight;
    let spilledNow = false;
    let spillPos = null;

    bodiesRef.current.forEach((entry) => {
      // eslint-disable-next-line no-param-reassign
      entry.age += 6;
      if (entry.spilled) return;

      const pos = entry.body.translation();
      const lx = pos.x - rootX;
      const ly = pos.y - rootY;
      const lz = pos.z - rootZ;

      const outsideFootprint = Math.abs(lx) > 2.05 || Math.abs(lz) > 1.05;
      if (ly < -0.5 || (outsideFootprint && ly < 0.72 && entry.age > 24)) {
        // eslint-disable-next-line no-param-reassign
        entry.spilled = true;
        sim.strikes += 1;
        spilledNow = true;
        spillPos = pos;
        return;
      }

      if (entry.age < 36 || outsideFootprint) return;
      const vel = entry.body.linvel();
      const speedSq = vel.x * vel.x + vel.y * vel.y + vel.z * vel.z;
      if (speedSq < 0.85) {
        const top = Math.max(0, ly + entry.halfY);
        if (top > tallest) tallest = top;
      }
    });

    const nextPeak = Math.round(tallest * 10) / 10;
    const prevPeak = sim.peakHeight;
    sim.peakHeight = nextPeak;

    let callout = null;
    let shouldIgnite = false;

    if (spilledNow && spillPos) {
      emitHitBurst(spillPos.x, spillPos.y + 0.3, spillPos.z, {
        color: '#ff5935',
        count: 8,
        speed: 4.5,
        rumble: true,
      });
      playArcadeSound('miss');
      callout = {
        text:
          sim.strikes >= MAX_STRIKES
            ? 'TOWER TOPPLED!'
            : `SPILL! ${MAX_STRIKES - sim.strikes} LEFT`,
        id: `spill-${sim.strikes}-${sim.ticks}`,
      };
    }

    if (!sim.ignited && nextPeak >= mode.igniteAt) {
      sim.ignited = true;
      shouldIgnite = true;
      emitHitBurst(rootX, rootY + 1.9, rootZ, {
        color: '#ffda39',
        count: 14,
        speed: 5.8,
        rumble: true,
      });
      playArcadeSound('go');
      callout = {
        text: 'DUMPSTER FIRE!',
        id: `ignite-${sim.ticks}`,
      };
    } else if (
      !spilledNow &&
      sim.nextMilestone < MILESTONES.length &&
      nextPeak >= MILESTONES[sim.nextMilestone]
    ) {
      const m = MILESTONES[sim.nextMilestone];
      sim.nextMilestone += 1;
      playArcadeSound('score');
      emitHitBurst(rootX, rootY + nextPeak, rootZ, {
        color: '#63f2fc',
        count: 8,
        speed: 4.4,
      });
      callout = {
        text: m >= 4 ? `SKY HIGH! ${m.toFixed(1)}m` : `${m.toFixed(1)}m!`,
        id: `mile-${m}`,
      };
    }

    const finished = sim.strikes >= MAX_STRIKES;
    if (
      nextPeak !== prevPeak ||
      sim.strikes !== state.strikes ||
      shouldIgnite ||
      callout ||
      finished
    ) {
      useGame.setState({
        score: nextPeak,
        strikes: sim.strikes,
        ...(shouldIgnite && { lit: true }),
        ...(callout && { callout }),
        ...(finished && { finished: true }),
      });
    }
  });

  const sampleShadows = useCallback((write) => {
    const sim = simRef.current;
    if (sim.reloadTimer > 0) return;
    write(sim.hookX, sim.hookY, 0, 0.78);
  }, []);

  return (
    <group position={SCENE_ROOT_POSITION}>
      <BlobShadows capacity={4} groundY={0.28} sample={sampleShadows} />

      {/* Anchored N64 Construction Tower Crane Mast */}
      <group position={[-3.45, 0, 0]}>
        {/* Concrete footing base */}
        <mesh position={[0, 0.2, 0]}>
          <boxGeometry args={[0.92, 0.4, 0.92]} />
          <meshStandardMaterial color="#7d8496" />
        </mesh>
        {/* Telescoping yellow lattice mast */}
        <group ref={mastRef}>
          {[-0.22, 0.22].map((mx) =>
            [-0.22, 0.22].map((mz) => (
              <mesh key={`${mx}-${mz}`} position={[mx, 3.5, mz]}>
                <boxGeometry args={[0.075, 7.0, 0.075]} />
                <meshStandardMaterial color="#f5b318" />
              </mesh>
            ))
          )}
          {[1.0, 2.2, 3.4, 4.6, 5.8, 6.8].map((my) => (
            <group key={my} position={[0, my, 0]}>
              <mesh>
                <boxGeometry args={[0.52, 0.06, 0.52]} />
                <meshStandardMaterial color="#232c54" />
              </mesh>
              <mesh rotation={[0, 0, 0.72]} position={[0, -0.5, 0.22]}>
                <boxGeometry args={[0.045, 0.82, 0.045]} />
                <meshStandardMaterial color="#f5b318" />
              </mesh>
              <mesh rotation={[0, 0, -0.72]} position={[0, -0.5, -0.22]}>
                <boxGeometry args={[0.045, 0.82, 0.045]} />
                <meshStandardMaterial color="#f5b318" />
              </mesh>
            </group>
          ))}
        </group>
      </group>

      {/* Cantilevered Crane Jib Boom & Swinging Pendulum */}
      <group ref={cranePivotRef} position={[0, 5.8, 0]}>
        {/* Mast apex & blinking red warning beacon */}
        <mesh position={[-3.45, 0.78, 0]}>
          <coneGeometry args={[0.38, 0.95, 4]} />
          <meshStandardMaterial color="#f5b318" />
        </mesh>
        <mesh position={[-3.45, 1.32, 0]}>
          <sphereGeometry args={[0.1, 8, 8]} />
          <meshBasicMaterial
            ref={beaconMatRef}
            color="#ff2a2a"
            toneMapped={false}
          />
        </mesh>
        {/* Main horizontal jib boom spanning mast to dumpster */}
        <mesh position={[-1.1, 0.16, 0]}>
          <boxGeometry args={[7.2, 0.22, 0.34]} />
          <meshStandardMaterial color="#f5b318" />
        </mesh>
        {/* Upper truss rail */}
        <mesh position={[-1.1, 0.36, 0]}>
          <boxGeometry args={[6.8, 0.07, 0.14]} />
          <meshStandardMaterial color="#232c54" />
        </mesh>
        {/* Concrete counterweight on back tail */}
        <mesh position={[-4.55, 0.14, 0]}>
          <boxGeometry args={[0.78, 0.52, 0.58]} />
          <meshStandardMaterial color="#6e768a" />
        </mesh>
        {/* Angled steel tie-rod cables from apex to jib */}
        <mesh position={[-1.65, 0.72, 0]} rotation={[0, 0, -0.27]}>
          <cylinderGeometry args={[0.024, 0.024, 3.8, 6]} />
          <meshStandardMaterial color="#cfd8ee" />
        </mesh>
        <mesh position={[-4.0, 0.72, 0]} rotation={[0, 0, 0.74]}>
          <cylinderGeometry args={[0.024, 0.024, 1.55, 6]} />
          <meshStandardMaterial color="#cfd8ee" />
        </mesh>
        {/* Trolley carriage above dumpster center */}
        <mesh position={[0, -0.02, 0]}>
          <boxGeometry args={[0.54, 0.24, 0.42]} />
          <meshStandardMaterial color="#232c54" />
        </mesh>
        <group ref={pendulumRef}>
          <mesh position={[0, -CABLE_LENGTH * 0.5, 0]}>
            <cylinderGeometry args={[0.032, 0.032, CABLE_LENGTH, 8]} />
            <meshStandardMaterial color="#cfd8ee" />
          </mesh>
          {/* Pulley block & animated 2-jaw claw */}
          <group position={[0, -CABLE_LENGTH + 0.12, 0]}>
            <mesh>
              <boxGeometry args={[0.34, 0.22, 0.28]} />
              <meshStandardMaterial color="#ffda39" />
            </mesh>
            <mesh
              position={[reloading ? -0.22 : -0.14, -0.2, 0]}
              rotation={[0, 0, reloading ? -0.45 : 0.18]}
            >
              <boxGeometry args={[0.07, 0.34, 0.12]} />
              <meshStandardMaterial color="#232c54" />
            </mesh>
            <mesh
              position={[reloading ? 0.22 : 0.14, -0.2, 0]}
              rotation={[0, 0, reloading ? 0.45 : -0.18]}
            >
              <boxGeometry args={[0.07, 0.34, 0.12]} />
              <meshStandardMaterial color="#232c54" />
            </mesh>
          </group>
          {!reloading && (
            <group position={[0, -CABLE_LENGTH - 0.08, 0]}>
              <HangingPreview itemKey={queue.current} />
            </group>
          )}
        </group>
      </group>

      {/* Vertical Plumb-Line Aim Guide */}
      <mesh ref={plumbRef} position={[0, 2, 0]} renderOrder={3}>
        <cylinderGeometry args={[0.025, 0.025, 1, 6]} />
        <meshBasicMaterial
          color="#ffda39"
          transparent
          opacity={0.48}
          toneMapped={false}
        />
      </mesh>

      {/* 3D Glowing Height Ruler beside the Dumpster */}
      <group position={[2.45, 0, 0]}>
        <mesh position={[0, 3.1, 0]}>
          <boxGeometry args={[0.08, 6.2, 0.08]} />
          <meshStandardMaterial color="#232c54" />
        </mesh>
        {/* Ignition threshold bar */}
        <mesh
          ref={igniteBarRef}
          position={[-0.22, mode.igniteAt, 0]}
          renderOrder={4}
        >
          <boxGeometry args={[0.52, 0.09, 0.09]} />
          <meshBasicMaterial color="#ff5935" toneMapped={false} />
        </mesh>
        {/* Current peak height marker */}
        <mesh
          ref={peakBarRef}
          position={[-0.26, 0.05, 0]}
          visible={false}
          renderOrder={5}
        >
          <boxGeometry args={[0.62, 0.1, 0.1]} />
          <meshBasicMaterial color="#ffda39" toneMapped={false} />
        </mesh>
      </group>

      {/* Dropped Dynamic Trash Stack */}
      {dropped.map((entry) => (
        <StackedPiece
          key={entry.id}
          entry={entry}
          onRegister={registerBody}
          onCollision={onCollision}
        />
      ))}
    </group>
  );
});
