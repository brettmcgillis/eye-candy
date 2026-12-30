import { TASK_OBS, createController } from './brain/controller.mjs';
import { bodyCentroid, createWorld, stepWorld } from './physics/world.mjs';
import { createRng } from './rng.mjs';
import { TASKS } from './tasks/index.mjs';

export function createMatch({
  task: taskName,
  roster,
  seed = 0,
  options = {},
  physics = {},
}) {
  const task = TASKS[taskName];
  const rng = createRng(`${taskName}:${seed}`);
  const {
    placements,
    arena,
    props = [],
  } = task.layout({ count: roster.length, rng, options });
  const entries = roster.map((member, k) => ({
    body: member.body,
    ...placements[k],
    role: 'agent',
  }));
  props.forEach((prop) => entries.push({ ...prop, role: 'prop' }));
  const world = createWorld({ bodies: entries, arena, params: physics });
  const agents = roster.map((member, k) => ({
    index: k,
    team: placements[k].team ?? 0,
    controller: member.brain
      ? createController(member.brain, world.bodies[k])
      : null,
    centroid: bodyCentroid(world, k),
    fitness: 0,
    reached: 0,
  }));
  const match = {
    task,
    rng,
    options,
    world,
    agents,
    props: props.map((_, k) => roster.length + k),
    events: [],
    state: {},
    obs: new Float64Array(TASK_OBS),
    steps: 0,
  };
  task.init(match);
  return match;
}

export function stepMatch(match) {
  const { world, agents, task, obs } = match;
  for (let k = 0; k < agents.length; k += 1) {
    const agent = agents[k];
    if (agent.controller) {
      agent.controller.sense(world);
      task.observe(match, k, obs);
      agent.controller.act(world, obs);
    }
  }
  stepWorld(world);
  for (let k = 0; k < agents.length; k += 1)
    bodyCentroid(world, k, agents[k].centroid);
  task.score(match);
  match.steps += 1;
}

export function runMatch(match, steps) {
  for (let s = 0; s < steps; s += 1) stepMatch(match);
  return match.agents.map((agent) => agent.fitness);
}
