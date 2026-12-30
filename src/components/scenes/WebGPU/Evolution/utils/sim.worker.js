import {
  TASKS,
  bodyFor,
  brainFromRecord,
  createController,
  createMatch,
  stepMatch,
} from '@modules/evolution';

const TICK_MS = 16;
const MAX_STEPS = 3;

const state = {
  match: null,
  epoch: 0,
  speed: 1,
  paused: false,
  acc: 0,
  last: 0,
  layout: null,
};

const post = (message, transfer = []) =>
  globalThis.postMessage(message, transfer);

function layoutOf(match) {
  return match.world.bodies.map((entry, index) => ({
    index,
    role: entry.role,
    team: entry.team ?? 0,
    vertexStart: entry.vertexStart,
    muscleStart: entry.muscleStart,
    body: {
      pos: entry.body.pos,
      faces: entry.body.faces,
      edges: entry.body.edges,
      muscles: entry.body.muscles,
    },
  }));
}

function frame() {
  const { match } = state;
  const { world } = match;
  const pos = Float32Array.from(world.pos0);
  const act = Float32Array.from(world.a);
  post(
    {
      type: 'frame',
      epoch: state.epoch,
      time: world.time,
      pos,
      act,
      goals: match.agents.map((a) => a.goal ?? null),
      fitness: match.agents.map((a) => a.fitness),
      reached: match.agents.map((a) => a.reached),
      score: match.state.score ?? null,
      events: match.events.splice(0),
    },
    [pos.buffer, act.buffer]
  );
}

function start(message) {
  state.epoch = message.epoch;
  const roster = message.roster.map((member) => ({
    body: bodyFor(member.genome),
    brain: member.brain ? brainFromRecord({ brain: member.brain }) : null,
  }));
  state.match = createMatch({
    task: message.task,
    roster,
    seed: message.seed,
    options: message.options,
    physics: message.physics,
  });
  state.acc = 0;
  post({
    type: 'layout',
    epoch: state.epoch,
    bodies: layoutOf(state.match),
    minA: state.match.agents[0]?.controller?.brain.minA ?? 0.5,
  });
  frame();
}

function tick() {
  const now = performance.now();
  const dt = Math.min(0.1, (now - (state.last || now)) / 1000);
  state.last = now;
  const { match } = state;
  if (!match || state.paused) return;
  state.acc += dt * state.speed;
  let steps = 0;
  while (state.acc >= match.world.h && steps < MAX_STEPS) {
    stepMatch(match);
    state.acc -= match.world.h;
    steps += 1;
  }
  if (steps === MAX_STEPS) state.acc = 0;
  if (steps > 0) frame();
}

globalThis.onmessage = ({ data }) => {
  if (data.type === 'start') start(data);
  else if (data.type === 'speed') state.speed = data.value;
  else if (data.type === 'pause') state.paused = data.value;
  else if (data.type === 'physics' && state.match)
    Object.assign(state.match.world, data.params);
  else if (data.type === 'goal' && state.match)
    TASKS[state.match.task.name].setGoal?.(state.match, data.x, data.z);
  else if (data.type === 'brain' && state.match) {
    const brain = brainFromRecord({ brain: data.brain });
    data.agents.forEach((k) => {
      state.match.agents[k].controller = createController(
        brain,
        state.match.world.bodies[k]
      );
    });
  }
};

setInterval(tick, TICK_MS);
