import makeCrickets from './crickets';
import { filterTo, gainTo, hiss } from './nodes';

export default function buildNight(ctx, air, crickets) {
  hiss(ctx, air, { frequency: 320, level: 0.12, type: 'lowpass' });
  const source = ctx.createBufferSource();
  source.buffer = makeCrickets(ctx);
  source.loop = true;
  source.connect(
    filterTo(ctx, gainTo(ctx, crickets, 0.2), {
      frequency: 5600,
      type: 'lowpass',
    })
  );
  source.start();
}
