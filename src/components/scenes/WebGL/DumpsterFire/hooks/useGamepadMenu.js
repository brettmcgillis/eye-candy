import { useEffect, useRef } from 'react';

const DEADZONE = 0.5;
const REPEAT_MS = 190;

function readDirection(pad) {
  const up = pad.buttons[12]?.pressed || (pad.axes[1] ?? 0) < -DEADZONE;
  const down = pad.buttons[13]?.pressed || (pad.axes[1] ?? 0) > DEADZONE;
  const left = pad.buttons[14]?.pressed || (pad.axes[0] ?? 0) < -DEADZONE;
  const right = pad.buttons[15]?.pressed || (pad.axes[0] ?? 0) > DEADZONE;
  if (up) return 'up';
  if (down) return 'down';
  if (left) return 'left';
  if (right) return 'right';
  return null;
}

/**
 * Lightweight Gamepad API navigator for DumpsterFire64 menus, pause, and
 * results screens. Only polls while `active` is true (zero cost in Free Play).
 */
export default function useGamepadMenu({
  active,
  onMove,
  onConfirm,
  onBack,
  onStart,
}) {
  const handlersRef = useRef({ onMove, onConfirm, onBack, onStart });
  handlersRef.current = { onMove, onConfirm, onBack, onStart };

  useEffect(() => {
    if (!active || typeof navigator === 'undefined' || !navigator.getGamepads) {
      return undefined;
    }

    let rafId = 0;
    const prev = { a: false, b: false, start: false, dir: null, dirAt: 0 };

    function tick(now) {
      const pads = navigator.getGamepads();
      let pad = null;
      for (let i = 0; i < pads.length; i += 1) {
        if (pads[i]?.connected) {
          pad = pads[i];
          break;
        }
      }

      if (pad) {
        const a = Boolean(pad.buttons[0]?.pressed);
        const b = Boolean(pad.buttons[1]?.pressed);
        const start = Boolean(pad.buttons[9]?.pressed);
        const dir = readDirection(pad);

        if (a && !prev.a) handlersRef.current.onConfirm?.();
        if (b && !prev.b) handlersRef.current.onBack?.();
        if (start && !prev.start) handlersRef.current.onStart?.();

        if (dir && (dir !== prev.dir || now - prev.dirAt >= REPEAT_MS)) {
          handlersRef.current.onMove?.(dir);
          prev.dirAt = now;
        }

        prev.a = a;
        prev.b = b;
        prev.start = start;
        prev.dir = dir;
      }

      rafId = window.requestAnimationFrame(tick);
    }

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [active]);
}
