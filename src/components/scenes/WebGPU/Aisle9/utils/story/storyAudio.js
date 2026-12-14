// The story's sound, synthesised: fluorescent hum, night air, the black
// hole's rumble, and the dialog's blips. Built on any BaseAudioContext, so
// the site plays it live and the video renders the same graph offline.

const FADE = 0.6;

function noiseBuffer(ctx, seconds = 4) {
  const buffer = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let seed = 9;
  for (let i = 0; i < data.length; i += 1) {
    seed = (seed * 16807) % 2147483647;
    data[i] = (seed / 2147483647) * 2 - 1;
  }
  return buffer;
}

function gainTo(ctx, destination, value = 0) {
  const gain = ctx.createGain();
  gain.gain.value = value;
  gain.connect(destination);
  return gain;
}

function tone(ctx, destination, { frequency, level, type = 'sine' }) {
  const oscillator = ctx.createOscillator();
  oscillator.type = type;
  oscillator.frequency.value = frequency;
  oscillator.connect(gainTo(ctx, destination, level));
  oscillator.start();
  return oscillator;
}

function hiss(ctx, destination, { frequency, level, q = 0.7, type }) {
  const source = ctx.createBufferSource();
  source.buffer = noiseBuffer(ctx);
  source.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = frequency;
  filter.Q.value = q;
  source.connect(filter).connect(gainTo(ctx, destination, level));
  source.start();
}

function buildHum(ctx, bus) {
  tone(ctx, bus, { frequency: 120, level: 0.05, type: 'sawtooth' });
  tone(ctx, bus, { frequency: 60, level: 0.16 });
  tone(ctx, bus, { frequency: 240.7, level: 0.025 });
  hiss(ctx, bus, { frequency: 900, level: 0.02, type: 'bandpass' });
}

function buildNight(ctx, bus) {
  hiss(ctx, bus, { frequency: 320, level: 0.12, type: 'lowpass' });
  const crickets = gainTo(ctx, bus, 0);
  tone(ctx, crickets, { frequency: 4300, level: 0.05 });
  const chirp = tone(ctx, crickets.gain, {
    frequency: 17,
    level: 0.35,
    type: 'square',
  });
  const phrase = ctx.createOscillator();
  phrase.frequency.value = 0.7;
  phrase.connect(gainTo(ctx, chirp.frequency, 9));
  phrase.start();
}

function buildRumble(ctx, bus) {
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

export function createStoryAudio(ctx) {
  const master = gainTo(ctx, ctx.destination, 0.8);
  const buses = {
    hum: gainTo(ctx, master),
    night: gainTo(ctx, master),
    rumble: gainTo(ctx, master),
  };
  buildHum(ctx, buses.hum);
  buildNight(ctx, buses.night);
  buildRumble(ctx, buses.rumble);

  const pluck = (when, { frequency, length, level, type = 'square' }) => {
    const envelope = gainTo(ctx, master, 0);
    envelope.gain.setValueAtTime(level, when);
    envelope.gain.exponentialRampToValueAtTime(0.0001, when + length);
    const oscillator = ctx.createOscillator();
    oscillator.type = type;
    oscillator.frequency.value = frequency;
    oscillator.connect(envelope);
    oscillator.start(when);
    oscillator.stop(when + length);
  };

  return {
    master,
    play: {
      blip: (when) =>
        pluck(when, { frequency: 520, length: 0.035, level: 0.035 }),
      chime(when) {
        pluck(when, { frequency: 784, length: 0.7, level: 0.16, type: 'sine' });
        pluck(when + 0.32, {
          frequency: 622,
          length: 1,
          level: 0.16,
          type: 'sine',
        });
      },
      mood(when, levels) {
        Object.entries(buses).forEach(([id, bus]) => {
          bus.gain.setTargetAtTime(levels[id] ?? 0, when, FADE / 3);
        });
      },
      select(when) {
        pluck(when, { frequency: 660, length: 0.07, level: 0.07 });
        pluck(when + 0.06, { frequency: 990, length: 0.12, level: 0.07 });
      },
      static(when) {
        const source = ctx.createBufferSource();
        source.buffer = noiseBuffer(ctx, 0.2);
        const envelope = gainTo(ctx, master, 0);
        envelope.gain.setValueAtTime(0.09, when);
        envelope.gain.exponentialRampToValueAtTime(0.0001, when + 0.18);
        source.connect(envelope);
        source.start(when);
      },
    },
  };
}

function toWav(buffer) {
  const samples = buffer.getChannelData(0);
  const view = new DataView(new ArrayBuffer(44 + samples.length * 2));
  const text = (offset, value) =>
    [...value].forEach((char, i) =>
      view.setUint8(offset + i, char.charCodeAt(0))
    );
  text(0, 'RIFF');
  view.setUint32(4, 36 + samples.length * 2, true);
  text(8, 'WAVEfmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, buffer.sampleRate, true);
  view.setUint32(28, buffer.sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  text(36, 'data');
  view.setUint32(40, samples.length * 2, true);
  samples.forEach((sample, i) =>
    view.setInt16(44 + i * 2, Math.max(-1, Math.min(1, sample)) * 32767, true)
  );
  const bytes = new Uint8Array(view.buffer);
  const chunks = [];
  for (let i = 0; i < bytes.length; i += 32768)
    chunks.push(String.fromCharCode(...bytes.subarray(i, i + 32768)));
  return btoa(chunks.join(''));
}

// The video's soundtrack: the cues the film logged, replayed offline.
export async function renderCues(cues, seconds) {
  const rate = 48000;
  const ctx = new OfflineAudioContext(1, Math.ceil(seconds * rate), rate);
  const audio = createStoryAudio(ctx);
  cues.forEach(({ at, levels, name }) =>
    audio.play[name](Math.max(at, 0), levels)
  );
  audio.master.gain.setValueAtTime(0.8, seconds - 1.2);
  audio.master.gain.linearRampToValueAtTime(0, seconds);
  return toWav(await ctx.startRendering());
}
