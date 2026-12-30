/* eslint-disable no-underscore-dangle */
import React, { memo, useEffect, useMemo, useRef } from 'react';

import { useGLTF } from '@react-three/drei';
import { useFrame, useGraph } from '@react-three/fiber';

import * as THREE from 'three';
import { SkeletonUtils } from 'three-stdlib';

import { modelFile } from '@utils/appUtils';

import {
  pathPoint,
  useCurve,
  useStops,
  wrapAngle,
} from '../../utils/alley/ratPath';

const MODEL = modelFile('black_rat.glb');
useGLTF.preload(MODEL);

const CLIPS = {
  run: 'Mammals|run_A1',
  walk: 'Mammals|walk_A1',
  idle: 'Mammals|idle_A1',
  sniff: 'Mammals|idle_A2',
};
const FADE = 0.18;
const STEP = { run: 0.11, walk: 0.2 };
const STEP_AMP = { run: 1, walk: 0.55 };
const TURN = { move: 14, face: 4 };

const tangent = new THREE.Vector3();
function Rat({ route, scale, speed, registry, splashes }) {
  const group = useRef();
  const { scene, animations } = useGLTF(MODEL);
  const clone = useMemo(() => SkeletonUtils.clone(scene), [scene]);
  const { nodes, materials } = useGraph(clone);
  const mixer = useMemo(() => new THREE.AnimationMixer(clone), [clone]);
  const actions = useMemo(
    () =>
      Object.fromEntries(
        Object.entries(CLIPS).map(([key, name]) => {
          const clip = animations.find((a) => a.name === name).clone();
          return [key, mixer.clipAction(clip)];
        })
      ),
    [animations, mixer]
  );
  const { curve, length, cycle } = useCurve(route.points, route.open);
  const stops = useStops(route, curve, length);
  const v = speed * (route.walk ? 0.45 : 1);
  const state = useRef({
    s: route.start * length,
    gait: null,
    pause: 0,
    pauseTotal: 1,
    face: null,
    yaw: null,
    step: 0,
    side: 1,
  });

  useEffect(() => {
    const mark = stops.find((stop) => stop.mark);
    if (!mark) return;
    Object.assign(group.current.userData, {
      cue: (lead) => {
        Object.assign(state.current, {
          s: (((mark.s - v * lead) % cycle) + cycle) % cycle,
          pause: 0,
          face: null,
          yaw: null,
        });
      },
    });
  }, [stops, v, cycle]);

  useEffect(() => () => mixer.stopAllAction(), [mixer]);

  useEffect(() => {
    const rats = registry.current;
    rats[route.name] = group.current;
    return () => {
      delete rats[route.name];
    };
  }, [registry, route.name]);

  useFrame((_, rawDelta) => {
    const dt = Math.min(Math.max(rawDelta, 0), 0.1);
    const st = state.current;

    let gait;
    if (st.pause > 0) {
      st.pause -= dt;
      gait = st.pause > st.pauseTotal * 0.5 ? 'sniff' : 'idle';
      if (st.pause <= 0) st.face = null;
    } else {
      const prev = st.s;
      st.s = (st.s + v * dt) % cycle;
      const hit = stops.find((stop) => prev < stop.s && st.s >= stop.s);
      if (hit) {
        Object.assign(st, {
          s: hit.s,
          pause: hit.pause,
          pauseTotal: hit.pause,
          face: hit.face,
        });
      }
      gait = route.walk ? 'walk' : 'run';
    }

    if (gait !== st.gait) {
      const next = actions[gait];
      next.reset().fadeIn(FADE).play();
      if (st.gait) actions[st.gait].fadeOut(FADE);
      st.gait = gait;
    }
    actions.run.timeScale = speed / 1.1;
    actions.walk.timeScale = (speed * 0.45) / 0.35;
    mixer.update(dt);

    const { u, back } = pathPoint(st.s, length, route.open);
    const p = curve.getPointAt(Math.min(u, 1));
    curve.getTangentAt(Math.min(u, 1), tangent);
    if (back) tangent.negate();
    group.current.position.set(p.x, 0, p.z);
    const heading = st.face ?? Math.atan2(tangent.x, tangent.z);
    st.yaw ??= heading;
    const turn = st.face === null ? TURN.move : TURN.face;
    st.yaw += wrapAngle(heading - st.yaw) * (1 - Math.exp(-turn * dt));
    group.current.rotation.y = st.yaw;

    if (splashes && STEP[gait]) {
      st.step -= dt;
      if (st.step <= 0) {
        st.step = STEP[gait];
        st.side = -st.side;
        const lateral = st.side * 0.025;
        splashes.emit(
          p.x + tangent.z * lateral + tangent.x * 0.06,
          p.z - tangent.x * lateral + tangent.z * 0.06,
          STEP_AMP[gait]
        );
      }
    }
  });

  return (
    <group ref={group} dispose={null}>
      <group scale={scale}>
        <primitive object={nodes._rootJoint} />
        {['Object_367', 'Object_369', 'Object_370'].map((name, i) => (
          <skinnedMesh
            key={name}
            geometry={nodes[name].geometry}
            material={
              materials[['blackrat_fur', 'blackrat_eyes', 'blackrat_body'][i]]
            }
            skeleton={nodes[name].skeleton}
            rotation={[-Math.PI / 2, 0, 0]}
            scale={10.325}
            castShadow
            frustumCulled={false}
          />
        ))}
      </group>
    </group>
  );
}

function SplashClock({ splashes }) {
  useFrame(({ clock }) => {
    Object.assign(splashes.now, { value: clock.elapsedTime });
  }, -1);
  return null;
}

function AlleyRats({ routes, scale, speed, registry, splashes }) {
  const rats = routes.map((route) => (
    <Rat
      key={route.name}
      route={route}
      scale={scale}
      speed={speed}
      registry={registry}
      splashes={splashes}
    />
  ));
  return (
    <>
      {splashes && <SplashClock splashes={splashes} />}
      {rats}
    </>
  );
}

export default memo(AlleyRats);
