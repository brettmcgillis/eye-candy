import { memo, useRef } from 'react';

import {
  useAfterPhysicsStep,
  useBeforePhysicsStep,
  useRapier,
} from '@react-three/rapier';

import { playArcadeSound } from '../hooks/useArcade';
import useGame from '../hooks/useGame';

const CASCADE_TIERS = [
  [36, 'AVALANCHE!'],
  [22, 'SMASH!'],
  [10, 'NICE!'],
];

export default memo(function WallScore() {
  const ticks = useRef(0);
  const settling = useRef(0);
  const { rapier } = useRapier();
  const bricks = useRef([]);
  const remaining = useRef(0);
  const shotRef = useRef({ count: 0, baseScore: 0, tier: 0 });

  useBeforePhysicsStep((world) => {
    if (!useGame.getState().shots || bricks.current.length) return;
    world.forEachRigidBody((body) => {
      if (!body.userData?.gameBrick) return;
      body.setBodyType(rapier.RigidBodyType.Dynamic, true);
      body.sleep();
      bricks.current.push({ body, origin: body.translation() });
    });
    remaining.current = bricks.current.length;
  });

  useAfterPhysicsStep(() => {
    const { mode, shots, finished, score } = useGame.getState();
    if (!shots || finished) return;

    if (shots !== shotRef.current.count) {
      shotRef.current.count = shots;
      shotRef.current.baseScore = score;
      shotRef.current.tier = 0;
    }

    if (shots === mode.lineup.length) settling.current += 1;
    ticks.current += 1;
    if (ticks.current % 6) return;

    const total = bricks.current.length;
    for (let i = 0; i < remaining.current; ) {
      const { body, origin } = bricks.current[i];
      const { x, y, z } = body.translation();
      if (
        Math.hypot(x - origin.x, z - origin.z) > 0.48 ||
        origin.y - y > 0.65
      ) {
        remaining.current -= 1;
        bricks.current[i] = bricks.current[remaining.current];
      } else i += 1;
    }

    const down = total - remaining.current;
    const done = settling.current >= 150;
    const burst = down - shotRef.current.baseScore;
    let callout = null;

    for (let i = 0; i < CASCADE_TIERS.length; i += 1) {
      const [threshold, label] = CASCADE_TIERS[i];
      const tierRank = CASCADE_TIERS.length - i;
      if (burst >= threshold && tierRank > shotRef.current.tier) {
        shotRef.current.tier = tierRank;
        callout = {
          text: `${label} +${burst}`,
          id: `${shots}-${tierRank}-${down}`,
        };
        playArcadeSound('score');
        break;
      }
    }

    if (score !== down || done || callout) {
      useGame.setState(
        callout
          ? { score: down, total, finished: done, callout }
          : { score: down, total, finished: done }
      );
    }
  });
  return null;
});
