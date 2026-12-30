import { planZoom } from './rorschachZoom.mjs';

export const SAMPLE_RATE = 48000;

const TAU = Math.PI * 2;

const midiHz = (midi) => 440 * 2 ** ((midi - 69) / 12);
const clamp01 = (u) => Math.min(1, Math.max(0, u));
const smoother = (u) => u * u * u * (u * (u * 6 - 15) + 10);

function hashUnit(n) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

// Bb, F, C, Dm (VI, III, VII, i in D minor) three times over, five voices
// low to high, so the last bar, under the mosaic, is the home chord and the
// loop starts again on Bb. The voicings are open and voice-led: above the
// bass no voice moves more than a whole step from one chord to the next.
// Each slide moves one voice on a beat while the rest hold: [beat, voice,
// midi]. The outer passes suspend the 3rd on beat 2 and let it back on beat
// 3; the middle pass steps one voice to the 6 on beat 3. A moving voice
// always keeps at least a 4th from its neighbours, so a slide never makes a
// second.
const CHORDS = [
  { lift: [3, 67], suspend: [4, 74, 72], voicing: [34, 50, 58, 65, 74] }, // Bb
  { lift: [4, 74], suspend: [2, 57, 55], voicing: [41, 48, 57, 65, 72] }, // F
  { lift: [4, 69], suspend: [3, 64, 65], voicing: [36, 48, 55, 64, 72] }, // C
  { lift: [4, 71], suspend: [3, 65, 64], voicing: [38, 50, 57, 65, 74] }, // Dm
];

const PROGRESSION = [0, 1, 2].flatMap((pass) =>
  CHORDS.map(({ lift, suspend: [voice, third, step], voicing }) => ({
    slides:
      pass === 1
        ? [[3, ...lift]]
        : [
            [2, voice, step],
            [3, voice, third],
          ],
    triad: [...new Set(voicing.map((midi) => midi % 12))],
    voicing,
  }))
);

// A voice further than this from its next note jumps rather than glides, so
// the bass never smears through the notes between.
const MAX_GLIDE = 2;

// The progression laid over `length` seconds: every voice's pitch, as a
// fractional MIDI note, at any moment.
export function createHarmony(length) {
  const bar = length / PROGRESSION.length;
  const beat = bar / 4;
  const slide = Math.min(0.35, beat * 0.4);
  const change = Math.min(0.5, beat * 0.6);
  const changes = [];
  const voices = PROGRESSION[0].voicing.map((midi, v) => {
    const glides = [];
    let current = midi;
    const glide = (start, duration, to) => {
      if (to === current) return;
      const jump = Math.abs(to - current) > MAX_GLIDE;
      const from = jump ? start + duration / 2 : start;
      const end = jump ? from + 0.02 : start + duration;
      glides.push({ end, from: current, start: from, to });
      changes.push(start);
      current = to;
    };
    PROGRESSION.forEach((chord, b) => {
      const t0 = b * bar;
      chord.slides
        .filter(([, voice]) => voice === v)
        .forEach(([beatNumber, , to]) => {
          glide(t0 + (beatNumber - 1) * beat, slide, to);
        });
      const next = PROGRESSION[(b + 1) % PROGRESSION.length].voicing[v];
      glide(t0 + bar - change / 2, change, next);
    });
    return { glides, start: midi };
  });
  changes.sort((a, b) => a - b);

  function pitches(time) {
    return voices.map(({ glides, start }) => {
      let value = start;
      for (let n = 0; n < glides.length; n += 1) {
        const g = glides[n];
        if (time >= g.end) value = g.to;
        else {
          if (time > g.start) {
            value =
              g.from +
              (g.to - g.from) * smoother((time - g.start) / (g.end - g.start));
          }
          break;
        }
      }
      return value;
    });
  }

  const classesAt = (time) =>
    new Set(pitches(time).map((midi) => Math.round(midi) % 12));

  // The pitch classes a cell may play at `time`: tones of the bar's triad
  // that the pad holds both now and a glide from now, so a note struck as a
  // voice starts to slide never lands a half step from where it goes. Empty
  // when two chords share nothing; the caller then waits for the glide.
  function playable(time) {
    const ahead = time + change;
    const b = Math.floor(ahead / bar) % PROGRESSION.length;
    const now = classesAt(time);
    const next = classesAt(ahead);
    return PROGRESSION[b].triad.filter((pc) => now.has(pc) && next.has(pc));
  }

  // When a note of `midi` played at `time` must let go: the first change of
  // the pad that leaves its pitch class out, or lands a voice off the triad
  // within a whole step of it.
  function releaseAt(time, midi) {
    const pc = midi % 12;
    for (let n = 0; n < changes.length; n += 1) {
      const at = changes[n];
      if (at > time - change) {
        const after = at + change;
        const { triad } =
          PROGRESSION[Math.floor(after / bar) % PROGRESSION.length];
        const sounding = pitches(after);
        const crowded = sounding.some(
          (tone) =>
            !triad.includes(Math.round(tone) % 12) && Math.abs(tone - midi) <= 2
        );
        if (crowded || !classesAt(after).has(pc)) return Math.max(time, at);
      }
    }
    return Infinity;
  }

  return { bar, beat, change, pitches, playable, releaseAt };
}

// The notes a cell may play at `time`, stacked through the octaves and cut to
// [low, high], less any within a whole step of a pad voice that is off the
// triad: a suspended or lifted tone is colour, and a note beside it crowds it.
function chordLadder(harmony, time, low, high) {
  const classes = harmony.playable(time);
  const colour = [time, time + harmony.change].flatMap((at) =>
    harmony
      .pitches(at)
      .filter((midi) => !classes.includes(Math.round(midi) % 12))
  );
  const ladder = [];
  for (let midi = low; midi <= high; midi += 1) {
    if (
      classes.includes(midi % 12) &&
      colour.every((tone) => Math.abs(tone - midi) > 2)
    ) {
      ladder.push(midi);
    }
  }
  return ladder;
}

const REGISTERS = [
  [50, 69],
  [55, 74],
  [62, 79],
  [67, 84],
];

function meanColor(styles) {
  let x = 0;
  let y = 0;
  let lightness = 0;
  let count = 0;
  styles.forEach((style) => {
    if (!style || style.visible === false) return;
    const { h, l, s } = style.color;
    x += Math.cos(h * TAU) * s;
    y += Math.sin(h * TAU) * s;
    lightness += l;
    count += 1;
  });
  return {
    hue: (Math.atan2(y, x) / TAU + 1) % 1,
    lightness: count > 0 ? lightness / count : 0.5,
    saturation: count > 0 ? Math.hypot(x, y) / count : 0,
  };
}

// The timeline's own landmarks, in seconds: when each zoom, the pan, the
// pull-back and the mosaic hold begin.
export function scoreSections(options) {
  const sections = [];
  let clock = options.zoomGrowth + options.zoomIntroHold;
  sections.push({ end: clock, start: 0, type: 'growth' });
  for (let level = 1; level <= options.zoomLevels; level += 1) {
    sections.push({
      end: clock + options.zoomTransition,
      level,
      start: clock,
      type: 'zoom',
    });
    clock += options.zoomTransition;
    sections.push({
      end: clock + options.zoomHold,
      level,
      start: clock,
      type: 'hold',
    });
    clock += options.zoomHold;
  }
  sections.push({ end: clock + options.zoomPan, start: clock, type: 'pan' });
  clock += options.zoomPan;
  sections.push({
    end: clock + options.zoomPullback,
    start: clock,
    type: 'pullback',
  });
  clock += options.zoomPullback;
  if (options.zoomMosaic) {
    sections.push({
      end: clock + options.zoomMosaicHold,
      start: clock,
      type: 'mosaic',
    });
    clock += options.zoomMosaicHold;
  }
  sections.push({ end: clock + options.zoomFade, start: clock, type: 'fade' });
  return sections;
}

// One note per cell, the moment it first appears: pitch from the hue of its
// drawn bundles, register from its size on screen (small cells sit higher),
// stereo position from where it appears, decay from its size. A glowing bundle
// rings as a bell. Hero bundles open the piece as an arpeggio over its growth.
export function scoreNotes(
  kernel,
  { length, overridesFor, height, options, presets, width }
) {
  const plan = planZoom(options, { height, width });
  const harmony = createHarmony(length);
  const pickNote = (time, register, hue) => {
    let at = time;
    let ladder = chordLadder(harmony, at, ...REGISTERS[register]);
    for (let wait = 0; ladder.length === 0 && wait < 4; wait += 1) {
      at += harmony.change / 2;
      ladder = chordLadder(harmony, at, ...REGISTERS[register]);
    }
    const index = Math.min(ladder.length - 1, Math.floor(hue * ladder.length));
    return { midi: ladder[index] ?? REGISTERS[register][0], time: at };
  };
  const notes = [];
  plan.ordered.forEach((cell, index) => {
    const config = presets[index];
    const styles = kernel.computeStyles(config.seed, config.bundleCount, {
      ...config,
      overrides: overridesFor(config),
    });
    const { hue, lightness } = meanColor(styles);
    const emissive = styles.some((style) => style?.emissive);
    if (cell.id === 0) {
      const visible = styles.filter(
        (style) => style && style.visible !== false
      );
      visible.forEach((style, n) => {
        const picked = pickNote(
          0.15 + (n * options.zoomGrowth * 0.8) / visible.length,
          0,
          style.color.h
        );
        notes.push({
          bell: style.emissive,
          brightness: 0.4 + style.color.l * 0.4,
          decay: 3.5,
          gain: 0.08,
          midi: picked.midi,
          pan: (n / Math.max(1, visible.length - 1)) * 1.2 - 0.6,
          time: picked.time,
        });
      });
      return;
    }
    const rect = cell.firstRect;
    const size = (rect.bottom - rect.top) / height;
    const register = Math.min(
      3,
      Math.max(1, Math.round(Math.log(1 / size) / Math.log(3) + 0.25))
    );
    const centre = ((rect.left + rect.right) / 2 / width) * 2 - 1;
    const time = cell.start / options.fps + hashUnit(cell.id) * 0.09;
    const picked = pickNote(time, register, hue);
    notes.push({
      bell: emissive,
      brightness: 0.25 + lightness * 0.6,
      decay: 0.7 + 2.6 * Math.sqrt(size),
      gain: 0.16 * Math.sqrt(size / 0.33) ** 0.6,
      midi: picked.midi,
      pan: Math.max(-0.9, Math.min(0.9, centre)),
      time: picked.time,
    });
  });

  if (options.zoomMosaic) {
    const downbeat = harmony.bar * (PROGRESSION.length - 1);
    const finale = PROGRESSION[PROGRESSION.length - 1].voicing.slice(1);
    finale.forEach((midi, n) => {
      notes.push({
        bell: true,
        brightness: 0.3,
        decay: 2.6,
        gain: 0.06,
        midi,
        pan: (n / (finale.length - 1)) * 1.4 - 0.7,
        time: downbeat + n * 0.16,
      });
    });
  }

  notes.sort((a, b) => a.time - b.time);
  let lo = 0;
  let hi = 0;
  notes.forEach((note) => {
    // eslint-disable-next-line no-param-reassign
    note.release = harmony.releaseAt(note.time, note.midi);
    while (notes[lo].time < note.time - 0.5) lo += 1;
    while (hi < notes.length && notes[hi].time < note.time + 0.5) hi += 1;
    const crowd = hi - lo;
    // eslint-disable-next-line no-param-reassign
    if (crowd > 3) note.gain /= (crowd / 3) ** 0.42;
  });
  return { harmony, notes, plan };
}

const RELEASE = 0.25;

function addPluck(out, note) {
  const { left: outLeft, right: outRight } = out;
  const start = Math.round(note.time * SAMPLE_RATE);
  const ring = Math.min(note.decay * 4, note.release - note.time + RELEASE);
  const length = Math.round((ring + 0.05) * SAMPLE_RATE);
  const releaseFrom = note.release - note.time;
  const freq = midiHz(note.midi);
  const ratio = note.bell ? 3.5 : 2;
  const index0 = note.bell ? 1.1 : 0.5 * note.brightness + 0.15;
  const left = Math.sqrt((1 - note.pan) / 2);
  const right = Math.sqrt((1 + note.pan) / 2);
  const gain = note.gain * (note.bell ? 1.1 : 1);
  for (let n = 0; n < length; n += 1) {
    const at = start + n;
    if (at >= outLeft.length) break;
    const t = n / SAMPLE_RATE;
    const attack = Math.min(1, t / 0.006);
    const letGo = 1 - smoother(clamp01((t - releaseFrom) / RELEASE));
    const env = attack * Math.exp(-t / note.decay) * letGo;
    const index = index0 * Math.exp(-t / (note.decay * 0.2));
    const value =
      Math.sin(TAU * freq * t + index * Math.sin(TAU * freq * ratio * t)) *
      env *
      gain;
    outLeft[at] += value * left;
    outRight[at] += value * right;
  }
}

// The progression as a pad: five gliding voices, each two detuned saws through
// a two-pole low-pass that breathes slowly. It swells in with the hero, lifts
// on the last chord and dies away over the final seconds so the loop can begin
// again from silence.
function addPad(out, harmony, length) {
  const { left: outLeft, right: outRight } = out;
  const block = 64;
  const total = outLeft.length;
  const voiceCount = PROGRESSION[0].voicing.length;
  const phase = Array.from({ length: voiceCount }, (_, v) => [
    hashUnit(v),
    hashUnit(v + 9),
  ]);
  const filter = Array.from({ length: voiceCount }, () => [0, 0, 0, 0]);
  const finaleStart = harmony.bar * (PROGRESSION.length - 1);
  for (let b0 = 0; b0 < total; b0 += block) {
    const t = b0 / SAMPLE_RATE;
    const midi = harmony.pitches(t);
    let env = smoother(clamp01(t / 5));
    env *= 1 + 0.35 * smoother(clamp01((t - finaleStart) / 1.5));
    env *= 1 - smoother(clamp01((t - (length - 2.6)) / 2.6));
    const cutoff =
      (250 + 550 * smoother(clamp01(t / 6))) *
      (1 + 0.25 * Math.sin(TAU * 0.07 * t));
    const g = 1 - Math.exp((-TAU * cutoff) / SAMPLE_RATE);
    const level = (0.3 * env) / voiceCount;
    for (let v = 0; v < voiceCount; v += 1) {
      const f = midiHz(midi[v]);
      const spread = (v / (voiceCount - 1)) * 1.2 - 0.6;
      const left = Math.sqrt((1 - spread) / 2);
      const right = Math.sqrt((1 + spread) / 2);
      const state = filter[v];
      for (let n = b0; n < Math.min(total, b0 + block); n += 1) {
        phase[v][0] = (phase[v][0] + f / SAMPLE_RATE) % 1;
        phase[v][1] = (phase[v][1] + (f * 1.003) / SAMPLE_RATE) % 1;
        const a = phase[v][0] * 2 - 1;
        const c = phase[v][1] * 2 - 1;
        state[0] += g * (a - state[0]);
        state[1] += g * (state[0] - state[1]);
        state[2] += g * (c - state[2]);
        state[3] += g * (state[2] - state[3]);
        outLeft[n] += (state[1] * 0.65 + state[3] * 0.35) * level * left * 2;
        outRight[n] += (state[3] * 0.65 + state[1] * 0.35) * level * right * 2;
      }
    }
  }
}

// Freeverb: eight damped combs and four allpasses per channel, the right
// channel's delays offset for width.
function reverb(input, { damp = 0.5, room = 0.88, wet = 0.38 } = {}) {
  const scale = SAMPLE_RATE / 44100;
  const combs = [1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617];
  const allpasses = [556, 441, 341, 225];
  const run = (signal, offset) => {
    const out = new Float32Array(signal.length);
    const comb = combs.map((d) => ({
      buffer: new Float32Array(Math.round((d + offset) * scale)),
      index: 0,
      store: 0,
    }));
    const all = allpasses.map((d) => ({
      buffer: new Float32Array(Math.round((d + offset) * scale)),
      index: 0,
    }));
    for (let n = 0; n < signal.length; n += 1) {
      const x = signal[n] * 0.015;
      let sum = 0;
      for (let k = 0; k < comb.length; k += 1) {
        const c = comb[k];
        const y = c.buffer[c.index];
        c.store = y * (1 - damp) + c.store * damp;
        c.buffer[c.index] = x + c.store * room;
        c.index = (c.index + 1) % c.buffer.length;
        sum += y;
      }
      for (let k = 0; k < all.length; k += 1) {
        const a = all[k];
        const y = a.buffer[a.index];
        a.buffer[a.index] = sum + y * 0.5;
        a.index = (a.index + 1) % a.buffer.length;
        sum = y - sum;
      }
      out[n] = sum * wet * 3;
    }
    return out;
  };
  return { left: run(input.left, 0), right: run(input.right, 23) };
}

// Renders `length` seconds, plus a tail that is folded back onto the start, so
// the track loops without a seam and the video's first seconds carry the
// reverb the loop would.
export const SCORE_LAYERS = ['notes', 'pad'];

export function renderScore(
  { harmony, notes },
  { layers = SCORE_LAYERS, length, tail = 4 }
) {
  const total = Math.round((length + tail) * SAMPLE_RATE);
  const dry = { left: new Float32Array(total), right: new Float32Array(total) };
  if (layers.includes('notes')) notes.forEach((note) => addPluck(dry, note));
  if (layers.includes('pad')) addPad(dry, harmony, length);
  const wet = reverb(dry);
  const frames = Math.round(length * SAMPLE_RATE);
  const out = {
    left: new Float32Array(frames),
    right: new Float32Array(frames),
  };
  for (let n = 0; n < total; n += 1) {
    const at = n % frames;
    out.left[at] += dry.left[n] * 0.8 + wet.left[n];
    out.right[at] += dry.right[n] * 0.8 + wet.right[n];
  }
  const highpass = Math.exp((-2 * Math.PI * 35) / SAMPLE_RATE);
  const last = [0, 0, 0, 0];
  for (let n = 0; n < frames; n += 1) {
    const l = out.left[n];
    const r = out.right[n];
    last[0] = highpass * (last[0] + l - last[2]);
    last[1] = highpass * (last[1] + r - last[3]);
    last[2] = l;
    last[3] = r;
    out.left[n] = Math.tanh(last[0] * 1.4) / 1.4;
    out.right[n] = Math.tanh(last[1] * 1.4) / 1.4;
  }
  return out;
}

export function wavBuffer({ left, right }) {
  const frames = left.length;
  const buffer = Buffer.alloc(44 + frames * 4);
  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + frames * 4, 4);
  buffer.write('WAVE', 8);
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(2, 22);
  buffer.writeUInt32LE(SAMPLE_RATE, 24);
  buffer.writeUInt32LE(SAMPLE_RATE * 4, 28);
  buffer.writeUInt16LE(4, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write('data', 36);
  buffer.writeUInt32LE(frames * 4, 40);
  for (let n = 0; n < frames; n += 1) {
    const l = Math.max(-1, Math.min(1, left[n]));
    const r = Math.max(-1, Math.min(1, right[n]));
    buffer.writeInt16LE(Math.round(l * 32767), 44 + n * 4);
    buffer.writeInt16LE(Math.round(r * 32767), 46 + n * 4);
  }
  return buffer;
}
