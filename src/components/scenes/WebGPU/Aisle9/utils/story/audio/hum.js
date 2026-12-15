import { filterTo, hiss, tone } from './nodes';

export default function buildHum(ctx, bus) {
  const soft = filterTo(ctx, bus, { frequency: 520, type: 'lowpass' });
  tone(ctx, soft, { frequency: 60, level: 0.1 });
  tone(ctx, soft, { frequency: 120, level: 0.03 });
  tone(ctx, soft, { frequency: 240.7, level: 0.006 });
  hiss(ctx, bus, { frequency: 900, level: 0.002, type: 'bandpass' });
}
