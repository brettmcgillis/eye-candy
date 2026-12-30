// The clock every Trucheterie clip and scene runs on. What the fronts do on it
// is planned by flow.js.
const clamp01 = (x) => Math.max(0, Math.min(1, x));

const easeInOutQuart = (x) =>
  x < 0.5 ? 8 * x ** 4 : 1 - (-2 * x + 2) ** 4 / 2;
const smoothstep = (a, b, x) => {
  const t = clamp01((x - a) / Math.max(b - a, 1e-6));
  return t * t * (3 - 2 * t);
};

const SETTLE_SECONDS = 0.35;

const phasesOf = ({
  driftExit = 'leave',
  exitSeconds = 3,
  glideSeconds = 2,
  growSeconds = 5,
  holdSeconds = 2.25,
  mode = 'flow',
}) => {
  const drifting = mode === 'drift';
  return {
    drifting,
    exit: drifting ? 0 : Math.max(0, exitSeconds),
    glide: drifting ? Math.max(0.4, glideSeconds) : 0,
    grow: Math.max(0.5, growSeconds),
    hold: Math.max(0, holdSeconds),
    unspool: drifting && driftExit === 'unspool',
  };
};

// One loop of the clip: a beat of empty frame, the reveal, the hold, then
// either the design snakes back out or the camera glides on.
export function motionCycleSeconds(options) {
  const { exit, glide, grow, hold } = phasesOf(options);
  return SETTLE_SECONDS + grow + hold + exit + glide;
}

// A scene or CLI field config's motion, as the clock's options.
export const motionOptionsOf = (config) => ({
  driftExit: config.blobDriftExit,
  exitSeconds: config.blobExitSeconds,
  glideSeconds: config.blobDriftGlideSeconds,
  growSeconds: config.blobGrowSeconds,
  holdSeconds: config.blobHoldSeconds,
  mode: config.blobMotionMode,
});

// Where a drifting field sits, in the plane's own turned frame: the glide
// follows the screen's diagonal whatever the plane's rotation.
export function glideOffset(glide, step, planeRotation = 0) {
  const heading = Math.PI * 0.75 - (planeRotation * Math.PI) / 180;
  const reach = glide * step * Math.SQRT2;
  return [Math.cos(heading) * reach, Math.sin(heading) * reach];
}

// How far the glide goes along each axis: enough that the old design has left
// a view `width` by `height` before the next one starts.
export const glideStep = (canvasSize, { height = 0, width = 0 } = {}) =>
  Math.max(canvasSize * 1.35, Math.min(width, height) / 2 + canvasSize * 0.75);

// Everything that moves, as a pure function of the clip's time: the scene
// and the CLI both draw exactly this. `grow` and `exit` are 0..1 on the
// plan's clock, `glide` 0..1 of the way to the next (empty) field, `slot`
// which field of the drift is on stage.
export function motionStateAt(seconds, options) {
  const { drifting, exit, glide, grow, hold, unspool } = phasesOf(options);
  const cycle = motionCycleSeconds(options);
  const safe = Math.max(0, seconds);
  const slot = Math.floor(safe / cycle + 1e-9);
  const local = Math.max(0, safe - slot * cycle);
  const held = SETTLE_SECONDS + grow;
  const leaving = held + hold;
  const glideAt = drifting ? clamp01((local - leaving) / glide) : 0;
  const tail = unspool
    ? clamp01(glideAt / 0.8)
    : clamp01((local - leaving) / Math.max(exit, 1e-6));
  const exits = local > leaving && (unspool || exit > 0);
  return {
    drifting,
    exit: exits ? tail : 0,
    glide: easeInOutQuart(glideAt),
    grow: clamp01((local - SETTLE_SECONDS) / grow),
    relief: drifting
      ? smoothstep(SETTLE_SECONDS + grow * 0.72, held + hold * 0.3, local) *
        (1 - smoothstep(leaving - 0.35, leaving, local))
      : 0,
    slot,
  };
}
