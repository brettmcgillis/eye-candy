/* eslint-disable no-bitwise */
import { useCallback, useEffect, useRef } from 'react';

// Procedural dry hollow ivory/bone clack & subtle steel-tray tick synthesizer.
// Lazily initializes Web Audio on the first user gesture when enabled.
export default function useBoneAudio(enabled) {
  const ctxRef = useRef(null);
  const noiseRef = useRef(null);
  const lastClackRef = useRef(0);

  const ensureContext = useCallback(() => {
    if (!enabled || typeof window === 'undefined') return null;
    if (!ctxRef.current) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      const ctx = new AudioCtx();
      // Deterministic short white-noise buffer for dry bone knock transients.
      const len = Math.floor(ctx.sampleRate * 0.12);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      let s = 1337;
      for (let i = 0; i < len; i += 1) {
        s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
        data[i] = (s / 4294967296) * 2 - 1;
      }
      ctxRef.current = ctx;
      noiseRef.current = buf;
    }
    if (ctxRef.current.state === 'suspended') {
      ctxRef.current.resume().catch(() => {});
    }
    return ctxRef.current;
  }, [enabled]);

  const playClack = useCallback(
    (intensity = 0.6) => {
      if (!enabled) return;
      const nowMs = performance.now();
      if (nowMs - lastClackRef.current < 42) return;
      lastClackRef.current = nowMs;

      const ctx = ensureContext();
      if (!ctx || !noiseRef.current) return;

      const t = ctx.currentTime;
      const gainLevel = Math.min(0.18, 0.05 + intensity * 0.1);
      const baseFreq = 760 + ((nowMs * 37) % 980);

      // 1. Hollow ivory dual-mode resonant click.
      const osc = ctx.createOscillator();
      const oscGain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(baseFreq * 1.35, t);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.72, t + 0.032);
      oscGain.gain.setValueAtTime(gainLevel * 0.75, t);
      oscGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.042);
      osc.connect(oscGain);
      oscGain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.045);

      // 2. Bandpass-filtered dry bone knock burst.
      const src = ctx.createBufferSource();
      src.buffer = noiseRef.current;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(baseFreq * 1.8, t);
      bp.Q.setValueAtTime(5.5, t);
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(gainLevel, t);
      nGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.032);
      src.connect(bp);
      bp.connect(nGain);
      nGain.connect(ctx.destination);
      src.start(t);
      src.stop(t + 0.038);
    },
    [enabled, ensureContext]
  );

  const playTrayTouch = useCallback(() => {
    if (!enabled) return;
    const ctx = ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(2150, t);
    osc.frequency.exponentialRampToValueAtTime(1680, t + 0.06);
    g.gain.setValueAtTime(0.032, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.065);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.07);
  }, [enabled, ensureContext]);

  useEffect(
    () => () => {
      if (ctxRef.current) {
        ctxRef.current.close().catch(() => {});
        ctxRef.current = null;
      }
    },
    []
  );

  return { playClack, playTrayTouch };
}
