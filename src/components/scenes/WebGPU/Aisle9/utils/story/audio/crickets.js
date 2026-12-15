import { between, seeded } from './random';

const RATE = 24000;
const SECONDS = 18;
const INSECTS = 5;
const SHAPE = [0.6, 0.85, 1, 0.92, 0.75];

function makeInsect(random, index) {
  const far = index >= 3;
  return {
    frequency: between(random, 3600, 4800),
    gap: [far ? 0.7 : 0.45, far ? 1.3 : 1],
    level: far ? between(random, 0.12, 0.2) : between(random, 0.3, 0.5),
    pan: between(random, -0.9, 0.9),
    period: between(random, 0.036, 0.046),
  };
}

function writePulse(channels, start, { amp, frequency, length, pan }) {
  const [left, right] = channels;
  const count = left.length;
  const first = Math.floor(start * RATE);
  const total = Math.floor(length * RATE);
  const angle = ((pan + 1) * Math.PI) / 4;
  for (let i = 0; i < total; i += 1) {
    const x = i / total;
    const envelope = Math.sin(Math.PI * x) ** 2;
    const sample =
      Math.sin(2 * Math.PI * frequency * (1 + 0.012 * (x - 0.5)) * (i / RATE)) *
      envelope *
      amp;
    const at = (first + i) % count;
    left[at] += sample * Math.cos(angle);
    right[at] += sample * Math.sin(angle);
  }
}

function writeChirps(channels, insect, random) {
  let time = random() * insect.gap[1];
  while (time < SECONDS) {
    const pulses = 3 + Math.floor(random() * 3);
    const length = between(random, 0.015, 0.025);
    const amp = insect.level * between(random, 0.8, 1);
    for (let p = 0; p < pulses; p += 1)
      writePulse(channels, time + p * insect.period, {
        amp: amp * SHAPE[p],
        frequency: insect.frequency,
        length,
        pan: insect.pan,
      });
    time += pulses * insect.period + between(random, ...insect.gap);
    if (random() < 0.12) time += between(random, 1, 2.2);
  }
}

// A looped buffer of separate insects, each a chirp of a few short pulses
// with real silence between; pulses wrap round the end so the loop is seamless.
export default function makeCrickets(ctx) {
  const random = seeded(4);
  const buffer = ctx.createBuffer(2, RATE * SECONDS, RATE);
  const channels = [buffer.getChannelData(0), buffer.getChannelData(1)];
  Array.from({ length: INSECTS }, (_, i) => makeInsect(random, i)).forEach(
    (insect) => writeChirps(channels, insect, random)
  );
  return buffer;
}
