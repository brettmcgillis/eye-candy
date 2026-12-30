#!/usr/bin/env node
import { usageFor } from '../src/modules/trucheterieBlob/renderOptions.mjs';
import { runVideo } from './lib/generatorCli.mjs';
import { sceneIconFile } from './lib/sceneIcons.mjs';
import {
  assertPalette,
  fieldAt,
  loadKernel,
  parseCli,
  rollArgs,
  withCapturer,
} from './lib/trucheterieBlobRender.mjs';

// A touch past 1 so the last cell the front reaches clears blobShader.js's
// GROWTH_AA falloff and reads as fully drawn.
const FULLY_GROWN = 1.05;
// A grown field recedes at twice its growth speed before the next one starts.
const RECEDE = 0.5;

// The modes that play the scene's own motion, by its Motion control's name.
const MOTIONS = { drift: 'drift', snake: 'flow' };

const easeInOut = (t) => t * t * (3 - 2 * t);

// Seconds on screen per field, and the growth dial at a given second.
function timeline(mode, options) {
  if (mode === 'growth') {
    const grow = options.growSeconds;
    const recede = grow * RECEDE;
    return {
      growthAt(seconds) {
        if (seconds < grow) return FULLY_GROWN * easeInOut(seconds / grow);
        const receding = seconds - grow - options.hold;
        if (receding <= 0) return FULLY_GROWN;
        return FULLY_GROWN * easeInOut(Math.max(0, 1 - receding / recede));
      },
      seconds: grow + options.hold + recede,
    };
  }
  return { growthAt: () => FULLY_GROWN, seconds: options.hold };
}

runVideo({
  kernelLabel: 'Trucheterie blob-field',
  loadKernel,
  nouns: 'fields',
  overlay: sceneIconFile('trucheterie'),
  parseCli,
  plan({ kernel, options, parsed, typed }) {
    assertPalette(kernel, parsed);
    const roll = rollArgs(kernel, { options, typed });
    // Triangle grids have no strokes to snake in, so a clip of them rolls squares.
    if (
      (options.mode === 'snake' || options.mode === 'drift') &&
      !typed.has('blobGridShape')
    ) {
      roll.pinned.blobGridShape = 'square';
    }
    const animated = options.mode !== 'montage';
    const motion = MOTIONS[options.mode];
    let clip = timeline(options.mode, options);
    const items = Array.from({ length: options.count }, (_, index) => {
      const drawn = fieldAt(kernel, { index, options, roll });
      if (options.mode === 'stream') drawn.config.blobLaneMode = 'Spectrum';
      if (motion) drawn.config.blobMotionMode = motion;
      return drawn;
    });
    if (motion === 'drift') {
      // The scene's drift keeps one look and takes a new seed each time.
      const [first] = items;
      items.forEach((drawn, index) => {
        if (index === 0) return;
        const seed = kernel.blob.seedFor(first.seed, index);
        Object.assign(drawn, {
          config: { ...first.config, blobSeed: seed },
          seed,
        });
      });
    }
    if (motion) {
      const settings = kernel.blob.motionOptionsOf(items[0].config);
      clip = {
        seconds: kernel.blob.motionCycleSeconds(settings),
        stateAt: (seconds) => kernel.blob.motionStateAt(seconds, settings),
      };
    }
    const frames = Math.max(1, Math.round(clip.seconds * options.fps));
    return {
      presets: () => items.map((drawn) => drawn.config),
      shots: items.map((drawn) => {
        let bounds = null;
        let still = null;
        return {
          async enter(capturer, { progress }) {
            bounds = await progress.stage(
              `laying out ${drawn.seed}`,
              async () =>
                capturer.setField(drawn.config, { moves: Boolean(motion) })
            );
          },
          exit: ({ progress }) =>
            progress.log(`rendered ${drawn.seed} (${frames} frames)`),
          async frame(capturer, { seconds }) {
            if (!animated && still) return still;
            if (motion) {
              capturer.setMotion(clip.stateAt(seconds), {
                bounds,
                margin: options.margin,
              });
            } else if (animated) {
              capturer.setGrowth(clip.growthAt(seconds));
              capturer.setPalettePhase(seconds * options.paletteDrift);
            }
            const image = await capturer.capture({
              backgroundColor: drawn.config.sceneBgColor,
              bounds,
              margin: options.margin,
              transparentBackground: options.transparent,
            });
            still = image.data;
            return still;
          },
          frames,
        };
      }),
    };
  },
  script: 'trucheterie',
  title: 'trucheterie',
  usageFor,
  withCapturer,
});
