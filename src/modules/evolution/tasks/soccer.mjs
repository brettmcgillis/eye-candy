import { buildBall } from '../body/buildBody.mjs';
import { bodyCentroid, resetBody } from '../physics/world.mjs';
import { BEACON, writeBeacon, writeMotion } from './beacons.mjs';

export const PITCH = {
  halfX: 7.5,
  halfZ: 4.6,
  goalHalfWidth: 1.7,
  goalHeight: 1.5,
  goalDepth: 1.2,
  kWall: 14000,
};

const BALL = buildBall({ radius: 0.5, cell: 0.34, mass: 3, stiffness: 1 });
const GOAL_REWARD = 6;

function nearest(match, k, sameTeam) {
  const me = match.agents[k];
  let best = null;
  let bestD = Infinity;
  match.agents.forEach((other, j) => {
    if (j === k || (other.team === me.team) !== sameTeam) return;
    const d = Math.hypot(
      other.centroid[0] - me.centroid[0],
      other.centroid[2] - me.centroid[2]
    );
    if (d < bestD) {
      bestD = d;
      best = other;
    }
  });
  return best;
}

function kickOff(match) {
  const ballIndex = match.props[0];
  resetBody(match.world, ballIndex, {
    x: match.rng.range(-0.4, 0.4),
    z: match.rng.range(-1.2, 1.2),
    lift: 0.3,
  });
  match.state.ball = bodyCentroid(match.world, ballIndex);
  match.state.ballPrev = [...match.state.ball];
}

export default {
  name: 'soccer',
  layout({ count, rng, options }) {
    const teamSize = options.teamSize ?? Math.ceil(count / 2);
    const placements = Array.from({ length: count }, (_, k) => {
      const team = k < teamSize ? 0 : 1;
      const slot = team === 0 ? k : k - teamSize;
      const lane = teamSize === 1 ? 0 : (slot / (teamSize - 1) - 0.5) * 4.4;
      const dir = team === 0 ? -1 : 1;
      return {
        team,
        x: dir * rng.range(2.6, 4.2),
        z: lane + rng.range(-0.4, 0.4),
        yaw: team === 0 ? Math.PI / 2 : -Math.PI / 2,
      };
    });
    return {
      placements,
      arena: PITCH,
      props: [{ body: BALL, x: 0, z: 0, lift: 0.3 }],
    };
  },
  init(match) {
    match.state.score = [0, 0];
    kickOff(match);
    match.agents.forEach((agent) => {
      agent.ballDistance = Math.hypot(
        match.state.ball[0] - agent.centroid[0],
        match.state.ball[2] - agent.centroid[2]
      );
    });
  },
  observe(match, k, out) {
    out.fill(0);
    const agent = match.agents[k];
    const { frame } = agent.controller;
    const { ball } = match.state;
    const attack = agent.team === 0 ? 1 : -1;
    writeBeacon(frame, ball[0], ball[2], out, BEACON.target);
    writeBeacon(frame, attack * PITCH.halfX, 0, out, BEACON.aim);
    const ally = nearest(match, k, true);
    if (ally)
      writeBeacon(frame, ally.centroid[0], ally.centroid[2], out, BEACON.ally);
    const rival = nearest(match, k, false);
    if (rival)
      writeBeacon(
        frame,
        rival.centroid[0],
        rival.centroid[2],
        out,
        BEACON.rival
      );
    const { h } = match.world;
    writeMotion(
      frame,
      (ball[0] - match.state.ballPrev[0]) / h,
      (ball[2] - match.state.ballPrev[2]) / h,
      out,
      BEACON.motion
    );
    out[BEACON.flags] = 1;
  },
  score(match) {
    const { state, world } = match;
    state.ballPrev = [...state.ball];
    bodyCentroid(world, match.props[0], state.ball);
    const push = state.ball[0] - state.ballPrev[0];
    match.agents.forEach((agent) => {
      const attack = agent.team === 0 ? 1 : -1;
      const d = Math.hypot(
        state.ball[0] - agent.centroid[0],
        state.ball[2] - agent.centroid[2]
      );
      agent.fitness += 2 * attack * push + 0.25 * (agent.ballDistance - d);
      agent.ballDistance = d;
    });
    if (
      Math.abs(state.ball[0]) > PITCH.halfX + 0.4 &&
      Math.abs(state.ball[2]) < PITCH.goalHalfWidth
    ) {
      const scorer = state.ball[0] > 0 ? 0 : 1;
      state.score[scorer] += 1;
      match.agents.forEach((agent) => {
        agent.fitness += agent.team === scorer ? GOAL_REWARD : -GOAL_REWARD;
      });
      match.events.push({
        type: 'scored',
        team: scorer,
        at: world.time,
        score: [...state.score],
      });
      kickOff(match);
      match.agents.forEach((agent) => {
        agent.ballDistance = Math.hypot(
          state.ball[0] - agent.centroid[0],
          state.ball[2] - agent.centroid[2]
        );
      });
    }
  },
};
