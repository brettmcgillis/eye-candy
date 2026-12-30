import React, { useEffect, useMemo, useRef } from 'react';

import { useFrame } from '@react-three/fiber';

import { Vector3 } from 'three';

import { clayBall } from '@modules/claymation';
import { performanceEyes, thumbPress } from '@modules/cumulus';
import { radians } from '@utils/math';

import { momentTime, performanceTime, posed, ramp } from './clayMoments';
import socketEye from './socketEye';
import useClayFinish from './useClayFinish';
import { tapNow } from './useSkullTap';

// Rough socket centres in the skull's own placement, at the model's default
// scale. Each eye then finds the middle of the empty space nearby.
const SOCKETS = [
  [-0.34, 0.385, 0.61],
  [0.205, 0.38, 0.61],
];
// The share of that space an eyeball fills, so it never touches bone.
const FILL = 0.88;
const MODEL_SCALE = 0.1;

const blink = (t, at) => ramp(t, at - 0.17, at) - ramp(t, at + 0.08, at + 0.25);

function loopEyes(t) {
  if (t === null) return null;
  return {
    out: ramp(t, 0.3, 1.1) - ramp(t, 5.1, 5.9),
    closed: Math.min(1, blink(t, 1.7) + blink(t, 4.5)),
    yaw: (ramp(t, 2.1, 2.3) - 2 * ramp(t, 2.8, 3.0)) * 0.6,
    pitch: 0,
    toCamera: ramp(t, 3.5, 3.7),
    shock: 0,
  };
}

export default function ClayEyes({ controls: c }) {
  const eyes = useRef([]);
  const irises = useRef([]);
  const balls = useRef([]);
  const sockets = useRef(null);
  const root = useRef();
  const finish = useClayFinish(c, 'Skull');
  const ball = useMemo(clayBall, []);
  const materials = useMemo(
    () => ({
      white: finish('#fffdf4', 0.002),
      iris: finish('#d6261f', 0.001),
      pupil: finish('#17171a', 0.001),
    }),
    [finish]
  );
  useEffect(() => () => ball.dispose(), [ball]);
  useEffect(
    () => () => Object.values(materials).forEach((m) => m.dispose()),
    [materials]
  );
  const look = useMemo(() => new Vector3(), []);

  useFrame(({ clock, camera }) => {
    const performing = performanceTime(c, clock);
    const acting =
      performing === null
        ? loopEyes(momentTime(c, 'eyeballs', clock))
        : performanceEyes(performing);
    root.current.visible = acting !== null && acting.out > 0.001;
    if (!acting) return;
    const { out, yaw, pitch, toCamera, shock } = acting;
    // Flinches from a tap.
    const tap = tapNow(c, posed(clock.elapsedTime));
    const flinch = tap ? thumbPress(tap.since, 0.4).depth : 0;
    const closed = Math.min(1, Math.max(acting.closed, flinch));
    sockets.current ??= (() => {
      const found = SOCKETS.map((guess) =>
        socketEye({
          skull: root.current.parent.parent,
          skip: root.current,
          guess,
          coating: c.claySkullThickness * c.clayAmount,
        })
      );
      return found.every(Boolean) ? found : null;
    })();
    if (!sockets.current) return;
    eyes.current.forEach((eye, i) => {
      const { position, clearance } = sockets.current[i];
      // Swells and shrinks about the middle of the socket.
      eye.position.set(...position);
      eye.scale.setScalar(clearance * FILL * out);
      eye.getWorldPosition(look);
      look.subVectors(camera.position, look).normalize();
      balls.current[i].rotation.set(
        pitch * (1 - toCamera) - Math.asin(look.y) * toCamera,
        yaw * (1 - toCamera) + Math.atan2(look.x, look.z) * toCamera,
        0
      );
      const iris = 1 - 0.3 * shock;
      irises.current[i].scale.set(
        iris * (1 + closed * 0.15),
        iris * (1 - closed * 0.93),
        1
      );
    });
  });

  return (
    <group
      position={[c.skullPosition.x, c.skullPosition.y, c.skullPosition.z]}
      rotation={[
        radians(c.skullRotation.x),
        radians(c.skullRotation.y),
        radians(c.skullRotation.z),
      ]}
      scale={c.skullScale / MODEL_SCALE}
    >
      <group ref={root} visible={false}>
        {SOCKETS.map((socket, i) => (
          <group
            key={socket[0]}
            ref={(node) => {
              eyes.current[i] = node;
            }}
          >
            <mesh geometry={ball} material={materials.white} castShadow />
            <group
              ref={(node) => {
                balls.current[i] = node;
              }}
            >
              <group
                ref={(node) => {
                  irises.current[i] = node;
                }}
              >
                <mesh
                  geometry={ball}
                  material={materials.iris}
                  position={[0, 0, 0.93]}
                  scale={[0.48, 0.48, 0.2]}
                />
                <mesh
                  geometry={ball}
                  material={materials.pupil}
                  position={[0, 0, 1.1]}
                  scale={[0.23, 0.23, 0.1]}
                />
              </group>
            </group>
          </group>
        ))}
      </group>
    </group>
  );
}
