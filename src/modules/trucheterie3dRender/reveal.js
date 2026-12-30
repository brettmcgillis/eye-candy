import {
  attribute,
  float,
  normalGeometry,
  positionGeometry,
  select,
  uniform,
} from 'three/tsl';

// The snake reveal for tubes: each lane's own tube, drawn as far as its front
// has got and closed there with a dome. @modules/trucheterie3d's flow.js says
// when the front reaches each ring.
export function createRevealUniforms() {
  return { exitU: uniform(0), growU: uniform(2) };
}

/* eslint-disable no-param-reassign */
export function setRevealState(motion, { exit = 0, grow = 2 } = {}) {
  motion.growU.value = grow;
  motion.exitU.value = exit;
}
/* eslint-enable no-param-reassign */

export function createRevealNodes(motion) {
  const flow = attribute('tubeFlow', 'vec4');
  // The ring's centre and its tube's radius.
  const ring = attribute('tubeRing', 'vec4');
  const tangent = attribute('tubeTangent', 'vec3');

  const leaving = motion.exitU.greaterThan(0);
  const speed = select(leaving, flow.w, flow.z).toVar();
  const inside = select(
    leaving,
    flow.y.sub(motion.exitU),
    motion.growU.sub(flow.x)
  )
    .mul(speed.abs())
    .toVar();
  // Which way along the tube its open end faces.
  const outward = tangent
    .mul(select(speed.lessThan(0), -1, 1))
    .mul(select(leaving, -1, 1))
    .toVar();
  const lean = float(1).sub(inside.div(ring.w)).clamp(0, 1).toVar();
  const girth = float(1).sub(lean.mul(lean)).max(0).sqrt().toVar();
  // Rings the front has not reached all wait, closed up, at its tip.
  const position = ring.xyz
    .add(positionGeometry.sub(ring.xyz).mul(girth))
    .add(outward.mul(inside.min(0)));
  const normal = normalGeometry
    .mul(girth.max(1e-3))
    .add(outward.mul(lean))
    .normalize()
    .toVarying();
  return { normal, position };
}
