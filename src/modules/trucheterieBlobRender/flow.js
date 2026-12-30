import {
  int,
  ivec2,
  max,
  min,
  select,
  smoothstep,
  textureLoad,
  uniform,
  vec2,
} from 'three/tsl';
import * as THREE from 'three/webgpu';

import { FLOW_TEXELS } from '@modules/trucheterieBlob';

// The GPU half of @modules/trucheterieBlob's lane flow.

export function createFlowUniforms() {
  const flowTexture = new THREE.DataTexture(
    new Float32Array(FLOW_TEXELS * 4),
    FLOW_TEXELS,
    1,
    THREE.RGBAFormat,
    THREE.FloatType
  );
  flowTexture.needsUpdate = true;
  return {
    exitU: uniform(0),
    flowLanesU: uniform(1),
    flowTexture,
    growU: uniform(2),
  };
}

/* eslint-disable no-param-reassign */
export function setFlowPlan(motion, plan) {
  motion.flowLanesU.value = plan.maxLanes;
  motion.flowTexture.image = {
    data: plan.texels,
    height: Math.max(1, plan.count),
    width: plan.width,
  };
  motion.flowTexture.dispose();
  motion.flowTexture.needsUpdate = true;
}

export function setFlowState(motion, { exit = 0, grow = 2 } = {}) {
  motion.growU.value = grow;
  motion.exitU.value = exit;
}
/* eslint-enable no-param-reassign */

// How far inside its lane's drawn length a fragment is, `along` its lane 0..1:
// the grid distance back from the front, or ahead of the tail on the way out.
export function insideFront(motion, { along, cell, lane, slot }) {
  const leaving = motion.exitU.greaterThan(0);
  const at = slot
    .mul(motion.flowLanesU)
    .add(lane)
    .mul(FLOW_TEXELS)
    .add(select(leaving, 2, 0))
    .toInt()
    .toVar();
  const times = textureLoad(motion.flowTexture, ivec2(at, int(cell))).toVar();
  const pace = textureLoad(
    motion.flowTexture,
    ivec2(at.add(1), int(cell))
  ).toVar();
  const arrives = min(
    times.x.add(along.mul(times.z)),
    min(
      times.y.add(along.oneMinus().mul(times.z)),
      // A seed opens as a circle.
      times.w.add(vec2(along.sub(0.5).mul(times.z), pace.y).length())
    )
  ).toVar();
  return select(
    leaving,
    arrives.sub(motion.exitU),
    motion.growU.sub(arrives)
  ).mul(pace.x);
}

// How much of a family's lane is drawn at a fragment, up to a round tip, and
// the ink round that tip. `family` is an arcFamily result.
export function laneReveal(
  motion,
  family,
  { cell, pathDivU, pen, pixel, slot }
) {
  const halfWidth = pathDivU.mul(2).reciprocal();
  const aside = halfWidth.sub(family.dBand).clamp(0, halfWidth);
  const inside = insideFront(motion, {
    along: family.along,
    cell,
    lane: family.lane,
    slot,
  }).toVar();
  const tip = halfWidth.sub(
    max(halfWidth.mul(halfWidth).sub(aside.mul(aside)), 0).sqrt()
  );
  const edge = vec2(max(halfWidth.sub(inside), 0), aside)
    .length()
    .sub(halfWidth);
  return {
    // The artwork's own strokes line a lane's sides.
    ink: select(
      inside.lessThan(halfWidth),
      smoothstep(pen.sub(pixel), pen.add(pixel), edge.abs()).oneMinus(),
      0
    ),
    shown: select(
      inside.greaterThanEqual(halfWidth.add(pixel)),
      1,
      smoothstep(pixel.negate(), pixel, inside.sub(tip))
    ).toVar(),
  };
}
