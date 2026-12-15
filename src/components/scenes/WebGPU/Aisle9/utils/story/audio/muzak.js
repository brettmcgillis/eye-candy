import { filterTo, gainTo } from './nodes';

// The loop plays from one looping buffer source through two filters the mood
// moves: thinner and darker through a camera, muffled outside the store. A
// slow wobble in the pitch stands in for the tape.
export default function buildMuzak(ctx, bus) {
  const cut = filterTo(ctx, bus, { frequency: 20000, type: 'lowpass' });
  const thin = filterTo(ctx, cut, { frequency: 20, type: 'highpass' });
  const entrance = gainTo(ctx, thin, 0);
  let source = null;

  return {
    attach(buffer, fade = 0) {
      if (!buffer || source) return;
      source = ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      source.connect(entrance);
      if (source.detune) {
        const wobble = ctx.createOscillator();
        wobble.frequency.value = 0.45;
        wobble.connect(gainTo(ctx, source.detune, 6));
        wobble.start();
      }
      entrance.gain.setValueAtTime(0, ctx.currentTime);
      entrance.gain.linearRampToValueAtTime(1, ctx.currentTime + fade);
      source.start();
    },
    cut: cut.frequency,
    thin: thin.frequency,
  };
}
