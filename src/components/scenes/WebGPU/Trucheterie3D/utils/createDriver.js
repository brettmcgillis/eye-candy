import {
  driftOffset,
  driftView,
  hasSnakes,
  pressureAt,
  snakeCycleSeconds,
  snakeStateAt,
} from '@modules/trucheterie3d';

const MAX_DELTA = 1 / 15;
const PAINT_INTERVAL = 1 / 24;
// A repaint re-picks every sample's colour (Spectrum blends per sample), so
// its rate backs off until it takes at most this share of the frame time.
const PAINT_BUDGET = 0.25;
const EMPTY = { exit: 0, glide: 0, grow: 0, relief: 0 };

// The scene's clock: `grow` and `drift` play the snake reveal the video CLI
// steps through, `flow` drifts the palette along channels, `inflate` breathes
// a membrane. `field` says which seed of a drift is on stage (`ready`) and is
// asked for the next (`want`); a solve still running holds the clock at an
// empty floor.
export default function createDriver() {
  let time = 0;
  let epoch = 0;
  let lastMode = 'off';
  let phase = 0;
  let sincePaint = 0;
  let interval = PAINT_INTERVAL;

  function snake(c, dt, rig, { camera, field, size }) {
    const cycle = snakeCycleSeconds(c);
    const slotAt = (seconds) => Math.floor(seconds / cycle + 1e-9);
    const drifting = c.motionMode === 'drift';
    const slot = drifting ? slotAt(time) : 0;
    const ready = field.ready(slot);
    field.want(slot, drifting);
    if (ready) time += dt;
    const next = ready && drifting && slotAt(time) !== slot;
    const state = ready && !next ? snakeStateAt(time, c) : EMPTY;
    if (!drifting) {
      rig.setMotion(c, state);
      return;
    }
    const view = driftView({
      aspect: size.width / Math.max(1, size.height),
      canvasSize: c.blobCanvasSize,
      fov: camera.fov ?? 30,
      relief: state.relief,
    });
    rig.setMotion(
      c,
      state,
      driftOffset(state.glide, c.blobCanvasSize, view.frame)
    );
    camera.position.set(...view.eye);
    camera.lookAt(...view.target);
  }

  return {
    restart() {
      time = 0;
    },

    step(c, delta, rig, renderer, stage) {
      const dt = Math.min(delta, MAX_DELTA);
      if (c.replayRef.current !== epoch || c.motionMode !== lastMode) {
        epoch = c.replayRef.current;
        lastMode = c.motionMode;
        time = 0;
        rig.resetMembrane(renderer);
      }

      if (rig.hasMembrane) {
        const inflating = c.motionMode === 'inflate';
        if (inflating) time += dt;
        rig.stepMembrane(
          renderer,
          delta,
          c,
          pressureAt(time, c, { cycle: inflating })
        );
      }

      if (hasSnakes(c)) {
        snake(c, dt, rig, stage);
        return;
      }
      stage.field.want(0, false);
      rig.setMotion(c, null);

      if (c.motionMode === 'flow' && c.paletteDrift !== 0) {
        phase += c.paletteDrift * dt;
        sincePaint += dt;
        if (sincePaint >= interval) {
          sincePaint = 0;
          const start = performance.now();
          rig.setPalettePhase(c, phase);
          const cost = (performance.now() - start) / 1000;
          interval = Math.max(PAINT_INTERVAL, cost / PAINT_BUDGET);
        }
      }
    },
  };
}
