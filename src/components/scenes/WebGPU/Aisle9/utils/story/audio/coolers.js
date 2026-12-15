import { COOLERS, INDOOR_LOOK } from '../../../data/soundSources';
import { getAnchor } from '../shots';
import { filterTo, gainTo, hiss, makePanner, tone } from './nodes';

export const toMetres = (position, anchor) =>
  position.map((value, i) => value - anchor[i]);

// One compressor drone shared by every emitter along the run, so the wall
// sounds wide and not like a dot, while each emitter is placed on its own.
export function buildCoolers(ctx, bus) {
  const drone = ctx.createGain();
  const body = filterTo(ctx, drone, { frequency: 900, type: 'lowpass' });
  const flutter = gainTo(ctx, body, 0.8);
  tone(ctx, flutter.gain, { frequency: 6.8, level: 0.05 });
  tone(ctx, flutter.gain, { frequency: 0.13, level: 0.1 });
  tone(ctx, flutter, { frequency: 57.5, level: 0.45 });
  tone(ctx, flutter, { frequency: 115, level: 0.3, type: 'triangle' });
  tone(ctx, flutter, { frequency: 172.5, level: 0.13 });
  tone(ctx, flutter, { frequency: 230.2, level: 0.05 });
  hiss(ctx, body, { frequency: 650, level: 0.05, q: 0.6, type: 'bandpass' });
  const anchor = getAnchor(INDOOR_LOOK);
  COOLERS.forEach(({ level, position }) => {
    const [x, y, z] = toMetres(position, anchor);
    drone.connect(
      gainTo(
        ctx,
        makePanner(ctx, bus, [x, y, z], { ref: 1, rolloff: 1.6 }),
        level
      )
    );
  });
}
