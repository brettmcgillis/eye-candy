import { filterTo, gainTo, noiseBuffer } from './nodes';

const NAMES = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const SHIFTS = { '': 0, '#': 1, b: -1 };

const frequency = (pitch) => 440 * 2 ** ((pitch - 69) / 12);

function midi(name) {
  const [, letter, accidental, octave] = name.match(/^([A-G])([b#]?)(\d)$/);
  return 12 * (Number(octave) + 1) + NAMES[letter] + SHIFTS[accidental];
}

// `C5+C6 13 1, Bb5 14 2` to one entry per note, in steps from the bar line.
export function parseBar(text) {
  if (!text) return [];
  return text.split(',').flatMap((entry) => {
    const [names, step, length] = entry.trim().split(' ');
    return names.split('+').map((name) => ({
      length: Number(length),
      pitch: midi(name),
      step: Number(step),
    }));
  });
}

// Partials of each voice, and how it is struck: the cheap end of General MIDI.
const VOICES = {
  bass: {
    attack: 0.004,
    decay: 0.35,
    hold: 0.3,
    partials: [0, 0.7, 1, 0.6, 0.35, 0.22, 0.12],
    release: 0.04,
  },
  keys: {
    attack: 0.003,
    decay: 0.4,
    hold: 0.25,
    partials: [0, 1, 0.6, 0.18, 0.3, 0.06, 0.08, 0.12],
    release: 0.07,
  },
  lead: {
    attack: 0.018,
    decay: 0.5,
    hold: 0.7,
    partials: [0, 1, 0.4, 0.36, 0.1, 0.14, 0, 0.06],
    release: 0.06,
  },
};

export function createVoice(ctx, out, name) {
  const { attack, decay, hold, partials, release } = VOICES[name];
  const wave = ctx.createPeriodicWave(
    new Float32Array(partials.length),
    Float32Array.from(partials)
  );

  return ({ length, level, pitch, when }) => {
    const oscillator = ctx.createOscillator();
    oscillator.setPeriodicWave(wave);
    oscillator.frequency.value = frequency(pitch);
    const envelope = gainTo(ctx, out, 0);
    envelope.gain.setValueAtTime(0, when);
    envelope.gain.linearRampToValueAtTime(level, when + attack);
    envelope.gain.setTargetAtTime(level * hold, when + attack, decay);
    envelope.gain.setTargetAtTime(0, when + length, release);
    oscillator.connect(envelope);
    oscillator.start(when);
    oscillator.stop(when + length + release * 6);
    return oscillator;
  };
}

// Percussion from one shared noise source: each hit only swings a gate open.
function noiseHit(ctx, source, out, { frequency: centre, length, q }) {
  const gate = gainTo(ctx, out, 0);
  source.connect(
    filterTo(ctx, gate, { frequency: centre, q, type: 'bandpass' })
  );
  return (when, level) => {
    gate.gain.setValueAtTime(0, when);
    gate.gain.linearRampToValueAtTime(level, when + 0.002);
    gate.gain.setTargetAtTime(0, when + 0.002, length);
  };
}

function kickHit(ctx, out) {
  return (when, level) => {
    const oscillator = ctx.createOscillator();
    oscillator.frequency.setValueAtTime(190, when);
    oscillator.frequency.exponentialRampToValueAtTime(52, when + 0.07);
    const envelope = gainTo(ctx, out, 0);
    envelope.gain.setValueAtTime(level, when);
    envelope.gain.setTargetAtTime(0, when, 0.05);
    oscillator.connect(envelope);
    oscillator.start(when);
    oscillator.stop(when + 0.35);
  };
}

export function createDrums(ctx, out) {
  const source = ctx.createBufferSource();
  source.buffer = noiseBuffer(ctx, 2);
  source.loop = true;
  source.start(0);
  const noise = (options) => noiseHit(ctx, source, out, options);
  return {
    hat: noise({ frequency: 8500, length: 0.014, q: 0.8 }),
    kick: kickHit(ctx, out),
    rim: noise({ frequency: 1800, length: 0.012, q: 3 }),
    shaker: noise({ frequency: 4200, length: 0.034, q: 1.2 }),
  };
}
