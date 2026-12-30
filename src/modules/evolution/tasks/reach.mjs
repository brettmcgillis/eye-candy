import { BEACON, clearBeacon, writeBeacon } from './beacons.mjs';

const REACH_RADIUS = 0.9;

function spawnGoal(match, k) {
  const { rng, options, world } = match;
  const agent = match.agents[k];
  const [cx, , cz] = agent.centroid;
  const bound = options.bound ?? 9;
  const aimed = agent.goal === null && options.goalAngle !== undefined;
  let found = null;
  for (let tries = 0; tries < 20 && !found; tries += 1) {
    const angle = aimed
      ? agent.yaw + options.goalAngle + rng.range(-0.3, 0.3)
      : rng.range(-Math.PI, Math.PI);
    const r = rng.range(options.minGoal ?? 3, options.maxGoal ?? 6);
    const x = cx + Math.sin(angle) * r;
    const z = cz + Math.cos(angle) * r;
    if (Math.abs(x) < bound && Math.abs(z) < bound) found = { x, z };
  }
  agent.goal = found ?? { x: -Math.sign(cx) * 3, z: -Math.sign(cz) * 3 };
  agent.goalDistance = Math.hypot(agent.goal.x - cx, agent.goal.z - cz);
  match.events.push({ type: 'goal', agent: k, at: world.time, ...agent.goal });
}

export default {
  name: 'reach',
  layout({ count, rng, options }) {
    const spacing = options.spacing ?? 3;
    const cols = Math.ceil(Math.sqrt(count));
    const placements = Array.from({ length: count }, (_, k) => ({
      x: ((k % cols) - (cols - 1) / 2) * spacing,
      z: (Math.floor(k / cols) - (Math.ceil(count / cols) - 1) / 2) * spacing,
      yaw: rng.range(-Math.PI, Math.PI),
      team: 0,
    }));
    return { placements, arena: null };
  },
  init(match) {
    const shared = match.options.sharedGoal;
    match.agents.forEach((agent, k) => {
      agent.goal = null;
      agent.yaw = match.world.bodies[k].yaw ?? 0;
      if (shared && k > 0) {
        agent.goal = match.agents[0].goal;
        agent.goalDistance = Math.hypot(
          agent.goal.x - agent.centroid[0],
          agent.goal.z - agent.centroid[2]
        );
      } else spawnGoal(match, k);
    });
  },
  setGoal(match, x, z) {
    match.agents.forEach((agent) => {
      agent.goal = { x, z };
      agent.goalDistance = Math.hypot(
        x - agent.centroid[0],
        z - agent.centroid[2]
      );
    });
  },
  observe(match, k, out) {
    out.fill(0);
    const agent = match.agents[k];
    writeBeacon(
      agent.controller.frame,
      agent.goal.x,
      agent.goal.z,
      out,
      BEACON.target
    );
    clearBeacon(out, BEACON.aim);
  },
  score(match) {
    match.agents.forEach((agent, k) => {
      const d = Math.hypot(
        agent.goal.x - agent.centroid[0],
        agent.goal.z - agent.centroid[2]
      );
      agent.fitness += agent.goalDistance - d;
      agent.goalDistance = d;
      if (d < REACH_RADIUS) {
        agent.fitness += 1;
        agent.reached += 1;
        match.events.push({ type: 'reached', agent: k, at: match.world.time });
        if (!match.options.holdGoal) {
          if (match.options.sharedGoal) {
            spawnGoal(match, 0);
            match.agents.forEach((other) => {
              other.goal = match.agents[0].goal;
              other.goalDistance = Math.hypot(
                other.goal.x - other.centroid[0],
                other.goal.z - other.centroid[2]
              );
            });
          } else spawnGoal(match, k);
        }
      }
    });
  },
};
