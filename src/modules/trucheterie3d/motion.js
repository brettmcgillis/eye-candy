import {
  glideOffset,
  glideStep,
  motionCycleSeconds,
  motionStateAt,
} from '@modules/trucheterieBlob';

// The snake reveal on @modules/trucheterieBlob's clock, so the scene, the CLI
// and the flat artwork all keep time together.
export const snakeOptionsOf = (config) => ({
  driftExit: config.driftExit,
  exitSeconds: config.exitSeconds,
  glideSeconds: config.driftGlideSeconds,
  growSeconds: config.growSeconds,
  holdSeconds: config.holdSeconds,
  mode: config.motionMode === 'drift' ? 'drift' : 'flow',
});

export const hasSnakes = ({ motionMode }) =>
  motionMode === 'grow' || motionMode === 'drift';

export const snakeStateAt = (seconds, config) =>
  motionStateAt(seconds, snakeOptionsOf(config));

export const snakeCycleSeconds = (config) =>
  motionCycleSeconds(snakeOptionsOf(config));

// Where a gliding field sits on the floor, as [x, z]: up and to the left, seen
// from above, clear of a `frame` { width, height } of ground.
export function driftOffset(glide, canvasSize, frame) {
  const [x, y] = glideOffset(glide, glideStep(canvasSize, frame));
  return [x, -y];
}

const DRIFT_TARGET = [0, 0.2, 0];
const FRAMED = 0.62;

// The drift's camera: straight down over the field, tipping a little while a
// finished design is held (`relief` 0..1) so its height shows. Fitted to the
// frame's narrower side.
export function driftView({ aspect, canvasSize, fov, relief }) {
  const tan = Math.tan((fov * Math.PI) / 360);
  const top = (canvasSize * FRAMED) / (tan * Math.min(1, aspect));
  const height = top * 2 * tan;
  return {
    eye: [0, top * (1 - 0.14 * relief), Math.max(0.02, top * 0.34 * relief)],
    far: top * 4,
    fov,
    frame: { height, width: height * aspect },
    near: 0.05,
    projection: 'perspective',
    target: DRIFT_TARGET,
    up: [0, 1, 0],
  };
}

export const inflateClipSeconds = (config) =>
  config.inflateSeconds + config.deflateSeconds;

// The membrane's target pressure: on for inflateSeconds, then off, looped
// under `inflate` motion; held on otherwise. The solver eases toward it.
export function pressureAt(seconds, config, { cycle = true } = {}) {
  if (!cycle) return config.membranePressure;
  const span = inflateClipSeconds(config);
  const t = span > 0 ? seconds % span : 0;
  return t < config.inflateSeconds ? config.membranePressure : 0;
}
