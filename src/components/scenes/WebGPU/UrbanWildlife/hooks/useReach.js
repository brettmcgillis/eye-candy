import { useEffect, useMemo, useRef } from 'react';

import { useFrame } from '@react-three/fiber';

import * as THREE from 'three';

import { REACHES, REACH_LOOK } from '../utils/raccoonReaches';
import { pointBone, rotateToward, solveReach } from '../utils/reachPose';

const BREATH = { bone: 'Spine2_06', rate: 2.3, amount: 0.035 };
const LOOK = { head: 'Head_012', nose: 'fLeftNose_023', hand: 'RightHand_042' };
const LOOK_BONES = [
  ['Neck02_010', 0.4],
  ['Head_012', 0.75],
];

const goalWorld = new THREE.Vector3();
const faceWorld = new THREE.Vector3();
const rootQ = new THREE.Quaternion();
const breathQ = new THREE.Quaternion();
const turnQ = new THREE.Quaternion();
const X_AXIS = new THREE.Vector3(1, 0, 0);
const Y_AXIS = new THREE.Vector3(0, 1, 0);
const upWorld = new THREE.Vector3();
const headPos = new THREE.Vector3();
const snout = new THREE.Vector3();
const lookGoal = new THREE.Vector3();
const lookDir = new THREE.Vector3();
const lensDir = new THREE.Vector3();
const tipPos = new THREE.Vector3();
const ease = (k) => k * k * (3 - 2 * k);

function buildLimbs(nodes, reach) {
  return (REACHES[reach] || []).map((limb) => {
    const chain = limb.chain.map((n) => nodes[n]).filter(Boolean);
    const tip = nodes[limb.tip];
    return {
      ...limb,
      chain,
      tip,
      bones: tip ? [...chain, tip] : chain,
      saved: [...chain, tip].map(() => new THREE.Quaternion()),
      goal: new THREE.Vector3(...limb.goal),
      axis: limb.axis && new THREE.Vector3(...limb.axis).normalize(),
      lens: limb.face === 'lens',
      face: Array.isArray(limb.face)
        ? new THREE.Vector3(...limb.face).normalize()
        : new THREE.Vector3(0, 0, 1),
      up: limb.up && new THREE.Vector3(...limb.up).normalize(),
    };
  });
}

function swayGoal(limb, t, phase) {
  const { goal = 0, rate = 1 } = limb.sway ?? {};
  return goalWorld.set(
    limb.goal.x + Math.sin(t * rate * 1.3 + phase) * goal,
    limb.goal.y + Math.sin(t * rate * 1.7 + phase * 2) * goal,
    limb.goal.z + Math.sin(t * rate * 0.9 + phase * 3) * goal * 0.5
  );
}

function swayFace(limb, t, phase) {
  const { turn = 0, rate = 1 } = limb.sway ?? {};
  turnQ.setFromAxisAngle(Y_AXIS, Math.sin(t * rate + phase) * turn);
  return faceWorld.copy(limb.face).applyQuaternion(turnQ);
}

function solveLimb(limb, group, t, phase, weight, camera) {
  const { chain, tip, bones, saved, axis, up } = limb;
  if (!tip || chain.length < 3) return;
  bones.forEach((bone, i) => saved[i].copy(bone.quaternion));
  solveReach(chain, tip, group.localToWorld(swayGoal(limb, t, phase)));
  if (axis) {
    const dir = limb.lens
      ? lensDir
          .subVectors(camera.position, tip.getWorldPosition(tipPos))
          .normalize()
      : swayFace(limb, t, phase).applyQuaternion(rootQ);
    pointBone(tip, axis, dir, up, up && upWorld.copy(Y_AXIS));
  }
  if (weight >= 1) return;
  bones.forEach((bone, i) => bone.quaternion.slerp(saved[i], 1 - weight));
  chain[chain.length - 1].updateMatrixWorld(true);
}

function lookAt(nodes, goal, weight) {
  const head = nodes[LOOK.head];
  const nose = nodes[LOOK.nose];
  if (!head || !nose) return;
  LOOK_BONES.forEach(([name, share]) => {
    const bone = nodes[name];
    if (!bone) return;
    head.getWorldPosition(headPos);
    nose.getWorldPosition(snout).sub(headPos).normalize();
    lookDir.subVectors(goal, headPos).normalize();
    rotateToward(bone, snout, lookDir, share * weight);
  });
}

function lookTarget(nodes, look, camera) {
  if (look === 'hand') return nodes[LOOK.hand]?.getWorldPosition(lookGoal);
  if (look === 'lens') return lookGoal.copy(camera.position);
  return null;
}

function restorePose(records) {
  records.forEach((rec, bone) => {
    if (bone.quaternion.equals(rec.post)) bone.quaternion.copy(rec.pre);
    else rec.pre.copy(bone.quaternion);
  });
}

function trackPose(records, bones) {
  bones.forEach((bone) => {
    if (!records.has(bone)) {
      const q = bone.quaternion.clone();
      records.set(bone, { pre: q, post: q.clone() });
    }
  });
}

export default function useReach(nodes, group, reach, fade, phase) {
  const limbs = useMemo(() => buildLimbs(nodes, reach), [nodes, reach]);
  const born = useRef({ limbs: null, at: 0 });
  const records = useMemo(() => new Map(), []);
  useEffect(() => {
    const look = REACH_LOOK[reach] ? LOOK_BONES.map(([n]) => nodes[n]) : [];
    trackPose(
      records,
      [nodes[BREATH.bone], ...look, ...limbs.flatMap((l) => l.bones)].filter(
        Boolean
      )
    );
    return () => {
      restorePose(records);
      records.clear();
    };
  }, [records, limbs, nodes, reach]);
  useFrame(({ clock, camera }) => {
    if (!group.current || !limbs.length) return;
    restorePose(records);
    const t = clock.elapsedTime;
    if (born.current.limbs !== limbs) born.current = { limbs, at: t };
    const weight =
      fade > 0 ? ease(Math.min(1, (t - born.current.at) / fade)) : 1;
    const spine = nodes[BREATH.bone];
    if (spine) {
      const breath = Math.sin(t * BREATH.rate + phase) * BREATH.amount;
      spine.quaternion.multiply(breathQ.setFromAxisAngle(X_AXIS, breath));
      spine.updateMatrixWorld(true);
    }
    group.current.getWorldQuaternion(rootQ);
    limbs.forEach((limb) =>
      solveLimb(limb, group.current, t, phase, weight, camera)
    );
    const goal = lookTarget(nodes, REACH_LOOK[reach], camera);
    if (goal) lookAt(nodes, goal, weight);
    records.forEach((rec, bone) => rec.post.copy(bone.quaternion));
  });
}
