// The story's sound, synthesised: fluorescent hum, night air and crickets,
// the black hole's rumble, store muzak, cooler hum and rat squeaks, and the
// dialog's blips. Built on any BaseAudioContext, so the site plays it live
// and the video renders the same graph offline.
import { buildCoolers } from './audio/coolers';
import buildHum from './audio/hum';
import { toFilmLevels } from './audio/levels';
import createListener from './audio/listener';
import buildMuzak from './audio/muzak';
import renderMuzak from './audio/muzakRender';
import buildNight from './audio/night';
import { gainTo, noiseBuffer } from './audio/nodes';
import buildRumble from './audio/rumble';
import createSqueaks from './audio/squeak';
import toWav from './audio/wav';

const FADE = 0.6;
const RUMBLE_FADE = 0.4;

export { renderMuzak };

export function createStoryAudio(ctx) {
  const master = gainTo(ctx, ctx.destination, 0.8);
  const buses = {
    coolers: gainTo(ctx, master),
    crickets: gainTo(ctx, master),
    hum: gainTo(ctx, master),
    muzak: gainTo(ctx, master),
    night: gainTo(ctx, master),
    rumble: gainTo(ctx, master),
  };
  buildHum(ctx, buses.hum);
  buildNight(ctx, buses.night, buses.crickets);
  buildRumble(ctx, buses.rumble);
  buildCoolers(ctx, buses.coolers);
  const muzak = buildMuzak(ctx, buses.muzak);
  const setListener = createListener(ctx);
  const squeak = createSqueaks(ctx, master);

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
    attachMuzak: muzak.attach,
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
      listener: setListener,
      mood(when, levels) {
        Object.entries(buses).forEach(([id, bus]) => {
          const level = levels[id] ?? 0;
          const fade = id === 'rumble' && level === 0 ? RUMBLE_FADE : FADE / 3;
          bus.gain.setTargetAtTime(level, when, fade);
        });
        muzak.cut.setTargetAtTime(levels.muzakCut ?? 20000, when, FADE / 3);
        muzak.thin.setTargetAtTime(levels.muzakThin ?? 20, when, FADE / 3);
      },
      select(when) {
        pluck(when, { frequency: 660, length: 0.07, level: 0.07 });
        pluck(when + 0.06, { frequency: 990, length: 0.12, level: 0.07 });
      },
      squeak,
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

// The video's soundtrack: the cues the film logged, replayed offline.
export async function renderCues(cues, seconds) {
  const rate = 48000;
  const ctx = new OfflineAudioContext(2, Math.ceil(seconds * rate), rate);
  const audio = createStoryAudio(ctx);
  audio.attachMuzak(await renderMuzak());
  cues.forEach(({ at, levels, name }) =>
    audio.play[name](
      Math.max(at, 0),
      name === 'mood' ? toFilmLevels(levels) : levels
    )
  );
  audio.master.gain.setValueAtTime(0.8, seconds - 1.2);
  audio.master.gain.linearRampToValueAtTime(0, seconds);
  return toWav(await ctx.startRendering());
}
