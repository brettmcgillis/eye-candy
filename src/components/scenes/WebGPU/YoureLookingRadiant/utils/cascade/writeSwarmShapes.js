import { EMISSION_EPSILON, readBody } from '@modules/radiantSwarm';

const SWARM_GAIN = 14;
const body = {};

// The swarm in cascade field units (y up, centred). An emitting particle is an
// opaque light; the rest are black occluders at their occluding radius. Glass
// leaves no trace here: the refraction pass bends the lit frame afterwards.
export default function writeSwarmShapes(
  shapes,
  swarm,
  params,
  palette,
  aspect
) {
  for (let i = 0; i < swarm.count; i += 1) {
    const p = swarm.particles[i];
    readBody(body, p, params);
    if (!body.glass) {
      const x = p.x - aspect / 2;
      const y = 0.5 - p.y;

      if (body.emission > EMISSION_EPSILON) {
        const c = palette[body.colorIndex % palette.length];
        const k = body.emission * params.lightStrength * SWARM_GAIN;
        shapes.disc(x, y, body.radius, { emit: [c.r * k, c.g * k, c.b * k] });
      } else if (body.occluderRadius > 0) {
        shapes.disc(x, y, body.occluderRadius);
      }
    }
  }
}
