import { useEffect } from 'react';

import { Howler } from 'howler';

import useSceneAudioStore from '@store/useSceneAudioStore';

import useGame from './useGame';

// 64-bit style layered WebAudio synth cues (brass swells, marimba clicks,
// sparkle chimes, and short slapback RSP-style echo) — no external assets.
function playVoice(
  context,
  destination,
  {
    freq,
    freqEnd,
    start,
    duration,
    type = 'sawtooth',
    gain = 0.04,
    detune = 0,
    cutoff = 2400,
    attack = 0.012,
  }
) {
  const osc = context.createOscillator();
  const filter = context.createBiquadFilter();
  const amp = context.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  if (freqEnd) {
    osc.frequency.exponentialRampToValueAtTime(freqEnd, start + duration);
  }
  if (detune) osc.detune.setValueAtTime(detune, start);

  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(cutoff * 1.4, start);
  filter.frequency.exponentialRampToValueAtTime(
    Math.max(260, cutoff * 0.45),
    start + duration
  );

  amp.gain.setValueAtTime(0.0001, start);
  amp.gain.exponentialRampToValueAtTime(gain, start + attack);
  amp.gain.exponentialRampToValueAtTime(0.0001, start + duration);

  osc.connect(filter).connect(amp).connect(destination);
  osc.start(start);
  osc.stop(start + duration + 0.02);
}

function createSlapback(context) {
  const input = context.createGain();
  const delay = context.createDelay(0.25);
  const wet = context.createGain();
  delay.delayTime.value = 0.085;
  wet.gain.value = 0.24;

  input.connect(context.destination);
  input.connect(delay);
  delay.connect(wet);
  wet.connect(context.destination);
  return input;
}

function brassNote(context, bus, freq, start, duration, gain = 0.032) {
  playVoice(context, bus, {
    freq,
    start,
    duration,
    type: 'sawtooth',
    detune: -6,
    gain,
    cutoff: 2200,
    attack: 0.015,
  });
  playVoice(context, bus, {
    freq,
    start,
    duration,
    type: 'sawtooth',
    detune: 6,
    gain: gain * 0.85,
    cutoff: 1900,
    attack: 0.018,
  });
  playVoice(context, bus, {
    freq: freq * 0.5,
    start,
    duration,
    type: 'triangle',
    gain: gain * 0.7,
    cutoff: 1200,
    attack: 0.01,
  });
}

function marimbaNote(context, bus, freq, start, duration = 0.11, gain = 0.05) {
  playVoice(context, bus, {
    freq,
    start,
    duration,
    type: 'triangle',
    gain,
    cutoff: 3200,
    attack: 0.004,
  });
  playVoice(context, bus, {
    freq: freq * 2,
    start,
    duration: duration * 0.5,
    type: 'sine',
    gain: gain * 0.35,
    cutoff: 4000,
    attack: 0.003,
  });
}

export function playArcadeSound(key) {
  const context = Howler.ctx;
  if (!context || !useSceneAudioStore.getState().audioEnabled) return;
  if (context.state === 'suspended') context.resume();

  const now = context.currentTime + 0.005;
  const bus = createSlapback(context);

  switch (key) {
    case 'select':
      marimbaNote(context, bus, 587.33, now, 0.08, 0.048);
      marimbaNote(context, bus, 880, now + 0.045, 0.1, 0.052);
      break;
    case 'tick':
      marimbaNote(context, bus, 440, now, 0.14, 0.06);
      playVoice(context, bus, {
        freq: 220,
        start: now,
        duration: 0.1,
        type: 'triangle',
        gain: 0.04,
        cutoff: 1400,
        attack: 0.004,
      });
      break;
    case 'go':
      brassNote(context, bus, 523.25, now, 0.34, 0.036);
      brassNote(context, bus, 659.25, now, 0.34, 0.03);
      brassNote(context, bus, 1046.5, now, 0.38, 0.032);
      break;
    case 'start':
      [392, 523.25, 659.25, 783.99].forEach((hz, i) =>
        brassNote(context, bus, hz, now + i * 0.065, 0.18, 0.028)
      );
      break;
    case 'score':
      marimbaNote(context, bus, 783.99, now, 0.12, 0.055);
      marimbaNote(context, bus, 1174.66, now + 0.055, 0.18, 0.06);
      playVoice(context, bus, {
        freq: 1567.98,
        start: now + 0.09,
        duration: 0.16,
        type: 'sine',
        gain: 0.028,
        cutoff: 4500,
        attack: 0.005,
      });
      break;
    case 'miss':
      playVoice(context, bus, {
        freq: 260,
        freqEnd: 165,
        start: now,
        duration: 0.18,
        type: 'sawtooth',
        gain: 0.036,
        cutoff: 900,
      });
      playVoice(context, bus, {
        freq: 195,
        freqEnd: 125,
        start: now + 0.09,
        duration: 0.22,
        type: 'triangle',
        gain: 0.04,
        cutoff: 700,
      });
      break;
    case 'warning':
      brassNote(context, bus, 349.23, now, 0.11, 0.03);
      brassNote(context, bus, 349.23, now + 0.13, 0.11, 0.03);
      break;
    case 'win':
      [
        [523.25, 0, 0.14],
        [659.25, 0.1, 0.14],
        [783.99, 0.2, 0.16],
        [1046.5, 0.32, 0.42],
      ].forEach(([hz, offset, dur]) =>
        brassNote(context, bus, hz, now + offset, dur, 0.032)
      );
      brassNote(context, bus, 659.25, now + 0.32, 0.42, 0.022);
      brassNote(context, bus, 783.99, now + 0.32, 0.42, 0.022);
      break;
    case 'record':
      [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98].forEach((hz, i) =>
        marimbaNote(context, bus, hz, now + i * 0.06, 0.2, 0.048)
      );
      brassNote(context, bus, 1046.5, now + 0.36, 0.48, 0.034);
      brassNote(context, bus, 1318.5, now + 0.36, 0.48, 0.026);
      break;
    case 'over':
      [
        [392, 370, 0],
        [349.23, 330, 0.16],
        [311.13, 293.66, 0.32],
        [261.63, 196, 0.48],
      ].forEach(([from, to, offset]) =>
        playVoice(context, bus, {
          freq: from,
          freqEnd: to,
          start: now + offset,
          duration: offset === 0.48 ? 0.36 : 0.15,
          type: 'sawtooth',
          gain: 0.034,
          cutoff: 1100,
        })
      );
      break;
    default:
      break;
  }
}

const storageKey = (mode) =>
  `dumpsterFire64.${mode.id}.${mode.level ?? 'main'}`;

const TIER_RANK = { bronze: 1, silver: 2, gold: 3 };

export function medalThresholds(mode) {
  if (mode.challenges) {
    return {
      gold: mode.gold,
      silver: mode.gold + 5,
      bronze: mode.gold + 11,
    };
  }
  if (mode.cleanup && !mode.waves) {
    return { gold: 1, silver: 1, bronze: 1 };
  }
  if (mode.tower) {
    return {
      gold: mode.gold,
      silver: Math.round(mode.gold * 7.2) / 10,
      bronze: Math.round(mode.gold * 4.8) / 10,
    };
  }
  return {
    gold: mode.gold,
    silver: Math.max(1, Math.round(mode.gold * 0.72)),
    bronze: Math.max(1, Math.round(mode.gold * 0.45)),
  };
}

export function medalTier(mode, value) {
  if (!value || value <= 0) return null;
  const { gold, silver, bronze } = medalThresholds(mode);
  if (mode.challenges) {
    if (value <= gold) return 'gold';
    if (value <= silver) return 'silver';
    if (value <= bronze) return 'bronze';
    return null;
  }
  if (value >= gold) return 'gold';
  if (value >= silver) return 'silver';
  if (value >= bronze) return 'bronze';
  return null;
}

export function bestTier(tiers) {
  return tiers.reduce((best, tier) => {
    if (!tier) return best;
    if (!best || TIER_RANK[tier] > TIER_RANK[best]) return tier;
    return best;
  }, null);
}

export function medal(mode, value) {
  return medalTier(mode, value) === 'gold';
}

export function roundValue({ mode, score, seconds, shots }) {
  if (mode.challenges) return shots;
  return mode.waves ? seconds : score;
}

export function recordFor(mode) {
  try {
    return Number(localStorage.getItem(storageKey(mode))) || 0;
  } catch {
    return 0;
  }
}

function saveRecord(state) {
  const { mode } = state;
  const value = roundValue(state);
  if (!value) return false;
  const previous = recordFor(mode);
  const improved =
    !previous || (mode.challenges ? value < previous : value > previous);
  if (!improved) return false;
  try {
    localStorage.setItem(storageKey(mode), String(value));
  } catch {
    /* Storage may be disabled in an embedded browser. */
  }
  return true;
}

export default function useArcade() {
  useEffect(() => {
    const unsubscribe = useGame.subscribe((state, prev) => {
      const { mode, finished, score, menu, feedback, countdown } = state;
      if (finished && !prev.finished) {
        const isRecord = saveRecord(state);
        if (isRecord) useGame.setState({ newRecord: true });
        const lost =
          (mode.waves && !medal(mode, roundValue(state))) ||
          (mode.lids && state.strikes >= 3);
        if (lost) playArcadeSound('over');
        else playArcadeSound(isRecord ? 'record' : 'win');
      } else if (countdown !== prev.countdown && countdown !== null) {
        playArcadeSound(countdown === 'GO!' ? 'go' : 'tick');
      } else if (state.round !== prev.round && mode && !countdown) {
        playArcadeSound('start');
      } else if (menu !== prev.menu || state.title !== prev.title) {
        playArcadeSound('select');
      } else if (score > prev.score && (mode?.challenges || mode?.cleanup)) {
        playArcadeSound('score');
      } else if (
        mode?.waves &&
        state.load > prev.load &&
        state.load >= state.total - 2
      ) {
        playArcadeSound('warning');
      } else if (
        feedback &&
        feedback !== prev.feedback &&
        feedback !== 'In flight…' &&
        feedback !== 'Nailed it!' &&
        !feedback.startsWith('Open!')
      ) {
        playArcadeSound('miss');
      }
    });
    return unsubscribe;
  }, []);
}
