import { WORLD_SCALE } from '../shots';
import { filterTo, gainTo, makePanner, noiseBuffer } from './nodes';
import { between, seeded } from './random';

const SPACING = 1.5;

function chirp(ctx, destination, noise, when, { length, level, pitch }) {
  const oscillator = ctx.createOscillator();
  oscillator.type = 'triangle';
  oscillator.frequency.setValueAtTime(pitch * 0.82, when);
  oscillator.frequency.exponentialRampToValueAtTime(
    pitch * 1.18,
    when + length * 0.35
  );
  oscillator.frequency.exponentialRampToValueAtTime(pitch * 0.9, when + length);
  const envelope = gainTo(ctx, destination, 0);
  envelope.gain.setValueAtTime(0, when);
  envelope.gain.linearRampToValueAtTime(level, when + 0.006);
  envelope.gain.exponentialRampToValueAtTime(0.0001, when + length);
  oscillator.connect(envelope);
  oscillator.start(when);
  oscillator.stop(when + length + 0.02);
  const breath = ctx.createBufferSource();
  breath.buffer = noise;
  breath.connect(
    filterTo(ctx, gainTo(ctx, envelope, 0.35), {
      frequency: pitch,
      q: 3,
      type: 'bandpass',
    })
  );
  breath.start(when);
  breath.stop(when + length + 0.02);
}

// A short high squeak, now and then a double, placed where the rat is (raw
// scene units) and at most one every SPACING seconds across all rats.
export default function createSqueaks(ctx, destination) {
  const random = seeded(21);
  const noise = noiseBuffer(ctx, 0.3);
  let lastAt = -Infinity;

  return (when, { position, strength = 0.5 }) => {
    if (when - lastAt < SPACING) return;
    lastAt = when;
    const bus = makePanner(
      ctx,
      destination,
      position.map((value) => value / WORLD_SCALE),
      { ref: 1.5, rolloff: 1.4 }
    );
    const pitch = between(random, 3000, 6500);
    const level = 0.05 + 0.08 * strength;
    const length = between(random, 0.03, 0.09);
    chirp(ctx, bus, noise, when, { length, level, pitch });
    if (random() < 0.3)
      chirp(ctx, bus, noise, when + length + between(random, 0.04, 0.09), {
        length: length * 0.85,
        level: level * 0.8,
        pitch: pitch * between(random, 0.95, 1.05),
      });
  };
}
