import { useCallback, useEffect, useRef } from 'react';

import { useThree } from '@react-three/fiber';

import { HOLE_CENTER } from '../data/script';
import { addShake, getAnchor, toWorld } from '../utils/story/shots';
import steerStick from '../utils/story/steerStick';
import { isOutdoor } from '../utils/story/steps';
import getWalkMap from '../utils/story/walkMap';
import useStoryStore from './useStoryStore';

const EYE = 1.6;
const WALK_SPEED = 1.9;
const RUN_SPEED = 3;
const ACCELERATION = 9;
const LOOK_SPEED = 0.0042;
const STICK_LOOK_SPEED = 2.2;
const MAX_PITCH = 1.2;
const CHECK_RADIUS = 1;
const CAPTURE_RADIUS = 1;
const PULL_SPEED = 2.6;

// The on-screen thumbstick writes here; keyboard and gamepad arrive through
// useOperatorInput.
export const thumbstick = { x: 0, y: 0 };

// Where the visitor is standing, for the checkpoint markers.
export const walkerSpot = { x: 0, z: 0 };

// First-person walking over the baked collision plan. Returns the per-frame
// update, which poses the camera and gives back its field of view.
export default function useWalker({ inputRef, moment }) {
  const gl = useThree((state) => state.gl);
  const bodyRef = useRef({
    pitch: 0,
    stride: 0,
    turn: 0,
    vx: 0,
    vz: 0,
    yaw: 0,
  });
  const walking = moment.explore === 'walk';

  useEffect(() => {
    if (!walking) return;
    const body = bodyRef.current;
    const { look, spot } = moment.start;
    [walkerSpot.x, walkerSpot.z] = spot;
    body.yaw = Math.atan2(spot[0] - look[0], spot[1] - look[1]);
    body.pitch = 0;
    body.turn = 0;
    body.vx = 0;
    body.vz = 0;
    thumbstick.x = 0;
    thumbstick.y = 0;
  }, [moment, walking]);

  useEffect(() => {
    if (!walking) return undefined;
    const { domElement } = gl;
    let drag = null;

    const start = (event) => {
      if (drag) return;
      drag = { id: event.pointerId, x: event.clientX, y: event.clientY };
    };
    const move = (event) => {
      if (drag?.id !== event.pointerId) return;
      const body = bodyRef.current;
      body.yaw -= (event.clientX - drag.x) * LOOK_SPEED;
      body.pitch = Math.min(
        Math.max(
          body.pitch - (event.clientY - drag.y) * LOOK_SPEED,
          -MAX_PITCH
        ),
        MAX_PITCH
      );
      drag.x = event.clientX;
      drag.y = event.clientY;
    };
    const end = (event) => {
      if (drag?.id === event.pointerId) drag = null;
    };

    domElement.addEventListener('pointerdown', start);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
    return () => {
      domElement.removeEventListener('pointerdown', start);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
    };
  }, [gl, walking]);

  return useCallback(
    (camera, delta, aspect) => {
      const story = useStoryStore.getState();
      const body = bodyRef.current;
      const input = inputRef.current;
      const map = getWalkMap(isOutdoor(moment.look) ? 'outdoor' : 'indoor');
      const held = story.cover !== null || story.find === 'open';

      const stick = steerStick(held ? { x: 0, y: 0 } : thumbstick);
      const ease = 1 - Math.exp(-ACCELERATION * delta);
      body.turn += (stick.turn - body.turn) * ease;
      body.yaw += (body.turn - input.lookX * STICK_LOOK_SPEED) * delta;
      body.pitch = Math.min(
        Math.max(
          body.pitch - input.lookY * STICK_LOOK_SPEED * delta,
          -MAX_PITCH
        ),
        MAX_PITCH
      );

      let right = held ? 0 : input.moveX;
      let back = held ? 0 : input.moveZ + stick.back;
      const push = Math.hypot(right, back);
      if (push > 1) {
        right /= push;
        back /= push;
      }
      const speed = input.boost ? RUN_SPEED : WALK_SPEED;
      const sin = Math.sin(body.yaw);
      const cos = Math.cos(body.yaw);
      body.vx += ((right * cos + back * sin) * speed - body.vx) * ease;
      body.vz += ((back * cos - right * sin) * speed - body.vz) * ease;

      let dx = body.vx * delta;
      let dz = body.vz * delta;
      let danger = 0;
      if (moment.pull && !held) {
        const hx = HOLE_CENTER[0] - walkerSpot.x;
        const hz = HOLE_CENTER[2] - walkerSpot.z;
        const distance = Math.hypot(hx, hz);
        danger = Math.min((1.25 / Math.max(distance, 0.4)) ** 4, 1);
        dx += (hx / distance) * PULL_SPEED * danger * delta;
        dz += (hz / distance) * PULL_SPEED * danger * delta;
        if (distance < CAPTURE_RADIUS) story.request(story.index + 1);
      }

      const fromX = walkerSpot.x;
      const fromZ = walkerSpot.z;
      map.move(walkerSpot, dx, dz);
      body.stride += Math.hypot(walkerSpot.x - fromX, walkerSpot.z - fromZ);

      moment.checkpoints?.forEach(({ spot }, i) => {
        if (
          Math.hypot(spot[0] - walkerSpot.x, spot[1] - walkerSpot.z) <
          CHECK_RADIUS
        )
          story.check(i);
      });
      if (moment.find) {
        const { radius, spot } = moment.find;
        story.nearFind(
          Math.hypot(spot[0] - walkerSpot.x, spot[1] - walkerSpot.z) < radius
        );
      }
      if (moment.finish && !held) {
        const { radius, spot } = moment.finish;
        if (Math.hypot(spot[0] - walkerSpot.x, spot[1] - walkerSpot.z) < radius)
          story.request(story.index + 1);
      }

      const bob = Math.sin(body.stride * 4.4) * 0.018;
      toWorld(
        camera.position,
        [
          walkerSpot.x,
          map.groundAt(walkerSpot.x, walkerSpot.z) + EYE + bob,
          walkerSpot.z,
        ],
        getAnchor(moment.look)
      );
      camera.rotation.set(body.pitch, body.yaw, 0, 'YXZ');
      if (danger > 0.02)
        addShake(camera.position, danger * 0.03, performance.now() / 1000);
      return (aspect < 1 ? 74 : 62) + danger * 26;
    },
    [inputRef, moment]
  );
}
