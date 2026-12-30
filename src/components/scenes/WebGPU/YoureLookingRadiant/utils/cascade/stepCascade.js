import writeComposition from '../compositions';
import { updateSceneUniforms } from '../sceneTSL';
import writeScene from '../writeScene';
import writeSwarmShapes from './writeSwarmShapes';

export function fieldSpan(aspect, margin) {
  return Math.max(aspect, 1) * (1 + margin);
}

// Fills the shape list and the glass uniforms for one frame and solves the
// cascade. Shared by the hook and the headless harness. Returns how many
// refracting bodies there are.
export default function stepCascade({
  config: c,
  height,
  palette,
  pipeline,
  renderer,
  stage,
  swarm,
  time,
  width,
}) {
  const aspect = width / height;
  const span = fieldSpan(aspect, c.fieldMargin);
  const { shapes } = pipeline;

  shapes.reset();
  writeComposition(shapes, { aspect, config: c, palette, span, time });
  if (c.composition === 'swarm' || c.cascadeSwarm) {
    writeSwarmShapes(shapes, swarm, c, palette, aspect);
  }

  pipeline.setLook(c, { height, phase: time, span, width });
  pipeline.solve(renderer);

  if (!c.cascadeSwarm && c.composition !== 'swarm') return 0;

  const counts = writeScene(stage.buffers, swarm, c, palette, height);
  updateSceneUniforms(stage.sceneUniforms, stage.buffers, counts);
  stage.viewSize.value.set(width, height);
  stage.setGlass(c);

  let refractors = 0;
  for (let i = 0; i < counts.bodyCount; i += 1) {
    if (stage.buffers.bodies[i].refract > 0.5) refractors += 1;
  }
  return refractors;
}
