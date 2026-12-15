import { gainTo, hiss, tone } from './nodes';

export default function buildRumble(ctx, bus) {
  const shaper = ctx.createWaveShaper();
  shaper.curve = Float32Array.from({ length: 257 }, (_, i) =>
    Math.tanh(((i - 128) / 128) * 2.6)
  );
  shaper.connect(bus);
  const swell = gainTo(ctx, shaper, 0.7);
  tone(ctx, swell, { frequency: 41, level: 0.5 });
  tone(ctx, swell, { frequency: 61.7, level: 0.35 });
  tone(ctx, swell, { frequency: 82.9, level: 0.22, type: 'triangle' });
  tone(ctx, swell.gain, { frequency: 0.23, level: 0.22 });
  hiss(ctx, bus, { frequency: 170, level: 0.5, type: 'lowpass' });
}
