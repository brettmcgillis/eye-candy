import { Quaternion, Vector3 } from 'three';

const ITERATIONS = 24;
const DAMPING = 0.85;

const bonePos = new Vector3();
const tipPos = new Vector3();
const toTip = new Vector3();
const toGoal = new Vector3();
const swing = new Quaternion();
const parentQ = new Quaternion();
const boneQ = new Quaternion();
const full = new Quaternion();

export function rotateToward(bone, from, to, weight) {
  swing.setFromUnitVectors(from, to);
  swing.slerp(full.identity(), 1 - weight);
  bone.parent.getWorldQuaternion(parentQ);
  bone.getWorldQuaternion(boneQ);
  bone.quaternion.copy(parentQ.invert().multiply(swing).multiply(boneQ));
  bone.updateMatrixWorld(true);
}

export function solveReach(chain, tip, goal) {
  for (let i = 0; i < ITERATIONS; i += 1) {
    chain.forEach((bone) => {
      bone.getWorldPosition(bonePos);
      tip.getWorldPosition(tipPos);
      toTip.subVectors(tipPos, bonePos).normalize();
      toGoal.subVectors(goal, bonePos).normalize();
      rotateToward(bone, toTip, toGoal, DAMPING);
    });
  }
}

const axisWorld = new Vector3();
const upNow = new Vector3();
const upWant = new Vector3();

const flatten = (v, n) => v.addScaledVector(n, -v.dot(n)).normalize();

export function pointBone(bone, localAxis, worldDir, localUp, worldUp) {
  bone.getWorldQuaternion(boneQ);
  axisWorld.copy(localAxis).applyQuaternion(boneQ).normalize();
  rotateToward(bone, axisWorld, worldDir, 1);
  if (!localUp) return;
  bone.getWorldQuaternion(boneQ);
  flatten(upNow.copy(localUp).applyQuaternion(boneQ), worldDir);
  flatten(upWant.copy(worldUp), worldDir);
  rotateToward(bone, upNow, upWant, 1);
}
