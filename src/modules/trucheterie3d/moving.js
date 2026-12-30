import buildTubeFlow from './flow';
import buildTubeMesh from './mesh';

// Everything a reveal draws a field's tubes from, as plain typed arrays, so a
// worker can have it ready before the field is on stage.
export default function buildMovingTubes(field, tubes, config) {
  return {
    flow: buildTubeFlow(field, tubes, config),
    mesh: buildTubeMesh(tubes, config, { moving: true }),
    stagger: config.motionStagger,
  };
}
