#!/usr/bin/env node
import { usageFor } from '../src/modules/trucheterie3d/renderOptions.mjs';
import { azimuthOffset, runVideo } from './lib/generatorCli.mjs';
import { sceneIconFile } from './lib/sceneIcons.mjs';
import {
  assertPalette,
  fieldAt,
  loadKernel,
  parseCli,
  rollArgs,
  withCapturer,
} from './lib/trucheterie3dRender.mjs';

// The modes that play the scene's own motion, by its Motion control's name.
const MOTIONS = { drift: 'drift', growth: 'grow', snake: 'grow' };

// Each field is one shot: how many frames it holds and what each frame sets
// before it is drawn (the snake's clock, the palette phase, or a step of
// the membrane's inflation from flat).
function planShot(kernel, drawn, options) {
  const { fps } = options;
  const motionMode = MOTIONS[options.mode];
  if (motionMode) {
    const { tubes } = kernel;
    const clock =
      options.mode === 'growth'
        ? { ...drawn.config, exitSeconds: 0, holdSeconds: options.hold }
        : drawn.config;
    const canvasSize = drawn.config.blobCanvasSize;
    const stateAt = (frame) =>
      tubes.snakeStateAt(frame / fps, { ...clock, motionMode });
    const topDown = (relief) =>
      tubes.driftView({
        aspect: options.width / options.height,
        canvasSize,
        fov: options.fov,
        relief,
      });
    return {
      frames: Math.max(
        1,
        Math.round(tubes.snakeCycleSeconds({ ...clock, motionMode }) * fps)
      ),
      prepare(capturer, frame) {
        const state = stateAt(frame);
        capturer.setMotion(
          state,
          tubes.driftOffset(state.glide, canvasSize, topDown(0).frame)
        );
      },
      // The drift's camera is the scene's own, not a fitted view.
      view:
        motionMode === 'drift'
          ? (frame) => topDown(stateAt(frame).relief)
          : null,
    };
  }
  if (options.mode === 'flow') {
    return {
      frames: Math.max(1, Math.round(options.hold * fps)),
      prepare: (capturer, frame) =>
        capturer.setPalettePhase(
          (drawn.config.paletteDrift * frame) / options.fps
        ),
    };
  }
  if (options.mode === 'inflate' && drawn.membrane) {
    const seconds = kernel.tubes.inflateClipSeconds(drawn.config);
    return {
      flat: true,
      frames: Math.max(1, Math.round(seconds * fps)),
      prepare: (capturer, frame) =>
        capturer.stepMembrane(
          1 / fps,
          kernel.tubes.pressureAt(frame / fps, drawn.config)
        ),
    };
  }
  return {
    frames: Math.max(1, Math.round(options.hold * fps)),
    prepare: () => {},
  };
}

runVideo({
  kernelLabel: 'Trucheterie3D',
  loadKernel,
  nouns: 'fields',
  overlay: sceneIconFile('trucheterie3d'),
  parseCli,
  plan({ kernel, options, parsed, typed }) {
    assertPalette(kernel, parsed);
    const roll = rollArgs(kernel, { options, typed });
    // A membrane has no strokes to snake in, so a clip of them rolls tubes.
    if (MOTIONS[options.mode] && !typed.has('lanesAs')) {
      roll.pinned.lanesAs = 'tubes';
    }
    const baseSeed = options.blobSeed ?? kernel.tubes.randomSeed();
    const items = Array.from({ length: options.count }, (_, index) =>
      fieldAt(kernel, { baseSeed, index, roll })
    );
    if (MOTIONS[options.mode]) {
      items.forEach(({ config }) => {
        Object.assign(config, { motionMode: MOTIONS[options.mode] });
      });
    }
    if (options.mode === 'drift') {
      // The scene's drift keeps one look and takes a new seed each time.
      const [first] = items;
      for (let index = 1; index < items.length; index += 1) {
        const config = {
          ...first.config,
          blobSeed: kernel.tubes.seedFor(first.config.blobSeed, index),
        };
        const field = kernel.tubes.buildField(config);
        items[index] = {
          config,
          field,
          name: config.blobSeed,
          ...kernel.tubes.buildForm(field, config),
        };
      }
    }
    const stable = options.mode === 'turntable' || options.orbit !== 0;
    return {
      presets: () => items.map(({ config }) => config),
      shots: items.map((drawn) => {
        const { flat, frames, prepare, view } = planShot(
          kernel,
          drawn,
          options
        );
        let bounds = null;
        return {
          enter(capturer) {
            bounds = capturer.load(drawn, { settle: !flat });
          },
          frame(capturer, clock) {
            prepare(capturer, clock.frame);
            if (view) return capturer.capture(view(clock.frame));
            return capturer.capture(
              kernel.tubes.frameView({
                azimuthOffset: azimuthOffset(options, clock),
                bounds,
                options,
                stable,
                view: options.view,
              })
            );
          },
          frames,
        };
      }),
    };
  },
  script: 'trucheterie3d',
  title: 'trucheterie3d',
  usageFor,
  withCapturer,
});
