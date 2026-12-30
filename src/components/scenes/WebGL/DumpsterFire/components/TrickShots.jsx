import React, { memo, useCallback, useEffect, useMemo, useRef } from 'react';

import { useThree } from '@react-three/fiber';
import {
  BallCollider,
  RigidBody,
  useAfterPhysicsStep,
  useRapier,
} from '@react-three/rapier';

import { Quaternion, Vector3 } from 'three';

import { GarbageBag } from '@elements/GarbageBags/GarbageBags';

import useGame from '../hooks/useGame';
import useThrowWhooshAudio from '../hooks/useThrowWhooshAudio';
import { SCENE_ROOT_POSITION } from '../utils/sceneData';
import { aim, closedAngle, origin, radius } from '../utils/trickShots';
import BlobShadows from './BlobShadows';
import { emitHitBurst } from './HitStars';
import TrickProps from './TrickProps';

const [rootX, rootY, rootZ] = SCENE_ROOT_POSITION;
const hinge = new Vector3(1, 0, 0);
const zero = { x: 0, y: 0, z: 0 };

function reset(body, position) {
  body.setTranslation(position, true);
  body.setLinvel(zero, true);
  body.setAngvel(zero, true);
  body.setRotation({ x: 0, y: 0, z: 0, w: 1 }, true);
}

function drawArc(path, start, v, banks) {
  const attr = path.geometry.attributes.position;
  const limit = 3.25 - 0.24 - radius;
  for (let i = 0; i < attr.count; i += 1) {
    const t = (i + 1) / 24;
    let x = start[0] + v.x * t;
    if (banks && x < -limit) x = -2 * limit - x;
    if (banks === 2 && x > limit) x = 2 * limit - x;
    if (banks === 2 && x < -limit) x = -2 * limit - x;
    attr.setXYZ(i, x, start[1] + v.y * t - 4.905 * t * t, start[2] + v.z * t);
  }
  attr.needsUpdate = true;
}

export default memo(function TrickShots({ challenges, whoosh, onCollision }) {
  const gl = useThree((s) => s.gl);
  const { rapier } = useRapier();
  const score = useGame((s) => s.score);
  const stage = challenges[Math.min(score, challenges.length - 1)];
  const start = useMemo(
    () => [
      (stage.fire ? -3.7 : 0) + (stage.sweep ? 3.75 : 0),
      origin[1],
      origin[2],
    ],
    [stage]
  );
  const path = useRef();
  const points = useMemo(() => new Float32Array(21 * 3), []);
  const body = useRef();
  const targets = useRef([]);
  const bankFlashRef = useRef({ '-1': 0, 1: 0 });
  const play = useThrowWhooshAudio();
  const round = useMemo(
    () => ({
      flight: null,
      lid: null,
      angle: closedAngle,
      rotation: new Quaternion(),
      positions: null,
      hits: new Set(),
      clear: 0,
    }),
    []
  );
  const data = useMemo(
    () => ({
      onBinEntry() {
        if (round.flight) round.flight.entered = true;
      },
    }),
    [round]
  );

  useEffect(() => {
    const canvas = gl.domElement;
    const { touchAction } = canvas.style;
    canvas.style.touchAction = 'none';
    let pointer = null;
    const press = { x: 0, y: 0 };
    function move(e) {
      if (e.pointerId === pointer)
        drawArc(
          path.current,
          start,
          aim(e, canvas.getBoundingClientRect(), press),
          stage.banks
        );
    }
    function down(e) {
      const { menu, finished } = useGame.getState();
      if (
        menu ||
        finished ||
        pointer !== null ||
        round.flight ||
        e.button !== 0 ||
        !e.isPrimary ||
        !body.current
      )
        return;
      pointer = e.pointerId;
      press.x = e.clientX;
      press.y = e.clientY;
      path.current.visible = true;
      canvas.setPointerCapture(pointer);
      move(e);
    }
    function cancel() {
      pointer = null;
      if (path.current) path.current.visible = false;
    }
    function up(e) {
      if (e.pointerId !== pointer) return;
      cancel();
      const { menu, finished, shots } = useGame.getState();
      if (menu || finished || round.flight) return;
      const v = aim(e, canvas.getBoundingClientRect(), press);
      round.positions ??= targets.current.map((target) => target.translation());
      round.flight = {
        ticks: 0,
        banks: new Set(),
        entered: false,
        second: !!round.lid,
      };
      body.current.setGravityScale(1, true);
      body.current.setLinvel(v, true);
      body.current.setAngvel({ x: -5, y: v.x, z: 1 }, true);
      play(whoosh);
      useGame.setState({ shots: shots + 1, feedback: 'In flight…' });
    }
    canvas.addEventListener('pointerdown', down);
    canvas.addEventListener('pointermove', move);
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', cancel);
    window.addEventListener('blur', cancel);
    const unsubscribe = useGame.subscribe((s) => {
      if (s.menu) cancel();
    });
    return () => {
      canvas.style.touchAction = touchAction;
      canvas.removeEventListener('pointerdown', down);
      canvas.removeEventListener('pointermove', move);
      canvas.removeEventListener('pointerup', up);
      canvas.removeEventListener('pointercancel', cancel);
      window.removeEventListener('blur', cancel);
      unsubscribe();
    };
  }, [gl, play, round, stage, start, whoosh]);

  const collide = useCallback(
    (event) => {
      onCollision?.(event);
      const other = event.other.rigidBody;
      const { flight } = round;
      if (!flight) return;
      if (other?.userData?.bank) {
        flight.banks.add(other.userData.bank);
        bankFlashRef.current[other.userData.bank] = 1;
        const pos = body.current?.translation();
        if (pos) {
          emitHitBurst(pos.x, pos.y, pos.z, {
            color: '#63f2fc',
            count: 7,
            speed: 4.6,
            rumble: true,
          });
        }
      }
      if (stage.lid && !round.lid && other?.userData?.lid) {
        round.lid = other;
        const pos = body.current?.translation();
        if (pos) {
          emitHitBurst(pos.x, pos.y, pos.z, {
            color: '#ff8c42',
            count: 8,
            speed: 4.8,
            rumble: true,
          });
        }
      }
    },
    [onCollision, round, stage]
  );

  useAfterPhysicsStep(() => {
    const { flight } = round;
    const state = useGame.getState();
    if (!flight || state.menu || state.finished) return;
    if (round.clear) {
      round.clear -= 1;
      if (!round.clear) {
        const prior = state.holeShots.reduce((sum, n) => sum + n, 0);
        const holeThrows = Math.max(1, state.shots - prior);
        useGame.setState({
          score: score + 1,
          holeShots: [...state.holeShots, holeThrows],
          finished: score + 1 === challenges.length,
          feedback: '',
          lit: false,
        });
      }
      return;
    }
    flight.ticks += 1;
    if (round.lid && round.angle > 0) {
      round.angle = Math.max(0, round.angle - 0.105);
      round.lid.setNextKinematicRotation(
        round.rotation.setFromAxisAngle(hinge, round.angle)
      );
    }
    targets.current.forEach((target) => {
      if (round.hits.has(target)) return;
      const { x, y, z } = target.translation();
      if (
        stage.sweep
          ? y < rootY - 0.5
          : y < rootY + 2.4 &&
            Math.abs(x - rootX) < 1.95 &&
            Math.abs(z - rootZ) < 0.98
      )
        round.hits.add(target);
    });
    const made = targets.current.length
      ? round.hits.size === targets.current.length
      : flight.entered &&
        flight.banks.size === (stage.banks ?? 0) &&
        (!stage.lid || flight.second);
    if (made) {
      round.clear = stage.fire ? 105 : 48;
      const prior = state.holeShots.reduce((sum, n) => sum + n, 0);
      const holeThrows = Math.max(1, state.shots - prior);
      let calloutText = 'NAILED IT!';
      if (holeThrows === 1) calloutText = 'HOLE IN ONE!';
      else if (holeThrows <= (stage.par ?? 2)) calloutText = 'PAR CLEAR!';
      emitHitBurst(rootX, rootY + 1.8, rootZ, {
        color: '#ffda39',
        count: 10,
        speed: 5.4,
        rumble: true,
      });
      useGame.setState({
        lit: !!stage.fire,
        feedback: 'Nailed it!',
        callout: { text: calloutText, id: `trick-${score}-${state.shots}` },
      });
      return;
    }
    if (flight.ticks < (stage.sweep ? 165 : 131)) return;
    const landed = round.hits.size;
    const ball = body.current;
    ball.setGravityScale(0, true);
    reset(ball, {
      x: rootX + start[0],
      y: rootY + start[1],
      z: rootZ + start[2],
    });
    if (!stage.sweep) {
      targets.current.forEach((target, i) => reset(target, round.positions[i]));
      round.hits.clear();
    }
    if (flight.second) {
      round.lid.setRotation(
        round.rotation.setFromAxisAngle(hinge, closedAngle),
        true
      );
      round.lid.setNextKinematicRotation(round.rotation);
      round.angle = closedAngle;
      round.lid = null;
    }
    round.flight = null;
    let feedback = 'Miss! Drag to retry.';
    if (stage.chain) feedback = `${landed} / 3 in. Aim for the middle bag.`;
    if (stage.banks && flight.entered) feedback = 'Missing a bank!';
    if (stage.sweep) feedback = `${round.hits.size} / 3 off the sidewalk`;
    if (round.lid) feedback = 'Open! Sink the next throw.';
    useGame.setState({ feedback });
  });

  const sampleShadows = useCallback((write) => {
    const ball = body.current;
    if (!ball) return;
    const pos = ball.translation();
    write(pos.x - rootX, pos.y - rootY, pos.z - rootZ, 0.78);
  }, []);

  return (
    <group position={SCENE_ROOT_POSITION}>
      <BlobShadows capacity={4} sample={sampleShadows} />
      <TrickProps stage={stage} targets={targets} bankFlashRef={bankFlashRef} />
      <points ref={path} visible={false} frustumCulled={false}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[points, 3]} />
        </bufferGeometry>
        <pointsMaterial size={0.22} color="#ffe442" toneMapped={false} />
      </points>
      <RigidBody
        ref={body}
        position={start}
        gravityScale={0}
        colliders={false}
        ccd
        userData={data}
        onCollisionEnter={collide}
      >
        <BallCollider
          args={[radius]}
          mass={1}
          friction={0}
          restitution={0.08}
          restitutionCombineRule={rapier.CoefficientCombineRule.Max}
          frictionCombineRule={rapier.CoefficientCombineRule.Min}
        />
        <GarbageBag scale={0.51} position={[0, -0.22, 0]} />
      </RigidBody>
    </group>
  );
});
