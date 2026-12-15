import { createDrums, createVoice, parseBar } from './muzakParts';
import { BARS, BAR_STEPS, DRUMS, PARTS, TEMPO } from './muzakScore';
import { filterTo, gainTo } from './nodes';
import { between, seeded } from './random';

const RATE = 24000;
const TAIL = 2;
const STEP = 60 / TEMPO / 4;
const BAR = STEP * BAR_STEPS;
const LEVEL = 0.1;

const MIX = { bass: 0.3, keys: 0.17, lead: 0.3 };
const DRUM_MIX = { hat: 0.16, kick: 0.5, rim: 0.3, shaker: 0.3 };

function room(ctx, destination) {
  const length = Math.floor(RATE * 0.9);
  const impulse = ctx.createBuffer(1, length, RATE);
  const data = impulse.getChannelData(0);
  const random = seeded(11);
  for (let i = 0; i < length; i += 1)
    data[i] =
      (random() * 2 - 1) * Math.exp((-6.9 * i) / (RATE * 0.7)) * (i > 480);
  const convolver = ctx.createConvolver();
  convolver.buffer = impulse;
  convolver.connect(gainTo(ctx, destination, 0.18));
  return convolver;
}

// Ceiling speakers: little bass, little air, a little room.
function speaker(ctx) {
  const squash = ctx.createDynamicsCompressor();
  squash.threshold.value = -20;
  squash.ratio.value = 4;
  squash.connect(gainTo(ctx, ctx.destination, 1));
  squash.connect(room(ctx, ctx.destination));
  return [
    { frequency: 6500, type: 'lowpass' },
    { frequency: 320, type: 'highpass' },
  ].reduce((next, stage) => filterTo(ctx, next, stage), squash);
}

function vibrato(ctx) {
  const wobble = ctx.createOscillator();
  wobble.frequency.value = 5.4;
  wobble.start(0);
  const depth = ctx.createGain();
  depth.gain.value = 9;
  wobble.connect(depth);
  return depth;
}

function schedule(ctx, bus) {
  const random = seeded(7);
  const sway = vibrato(ctx);
  Object.entries(PARTS).forEach(([name, bars]) => {
    const play = createVoice(ctx, gainTo(ctx, bus, MIX[name]), name);
    bars.forEach(({ level, text }, bar) =>
      parseBar(text).forEach(({ length, pitch, step }) => {
        const voice = play({
          length: length * STEP * 0.94,
          level: level * between(random, 0.88, 1),
          pitch,
          when: bar * BAR + step * STEP,
        });
        if (name === 'lead') sway.connect(voice.detune);
      })
    );
  });
  const drums = createDrums(ctx, bus);
  Object.entries(DRUMS).forEach(([name, pattern]) => {
    for (let step = 0; step < BARS * BAR_STEPS; step += 1) {
      const hit = Number(pattern[step % pattern.length]) || 0;
      if (hit) drums[name](step * STEP, (hit / 9) * DRUM_MIX[name]);
    }
  });
}

// The tail past the loop is folded onto its start, so the seam is silent.
function fold(rendered, loop) {
  const data = rendered.getChannelData(0);
  const out = new Float32Array(loop);
  out.set(data.subarray(0, loop));
  for (let i = 0; i < data.length - loop; i += 1) out[i] += data[loop + i];
  let sum = 0;
  out.forEach((sample) => {
    sum += sample * sample;
  });
  const gain = LEVEL / Math.sqrt(sum / loop);
  return out.map((sample) => sample * gain);
}

async function render() {
  const loop = Math.round(BARS * BAR * RATE);
  const ctx = new OfflineAudioContext(1, loop + Math.ceil(TAIL * RATE), RATE);
  schedule(ctx, speaker(ctx));
  const out = fold(await ctx.startRendering(), loop);
  const buffer = ctx.createBuffer(1, loop, RATE);
  buffer.copyToChannel(out, 0);
  return buffer;
}

let cached = null;

export default function renderMuzak() {
  cached ??= render().catch(() => null);
  return cached;
}
