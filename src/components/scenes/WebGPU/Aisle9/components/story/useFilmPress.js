import { useEffect, useState } from 'react';

import useStoryStore from '../../hooks/useStoryStore';

const PRESS_LEAD = 0.3;
const PRESS_HOLD = 0.25;

const pressedAt = (elapsed, turn) =>
  elapsed >= turn - PRESS_LEAD && elapsed < turn - PRESS_LEAD + PRESS_HOLD;

// Which button the film's invisible player is holding down right now, from
// the same clock Director turns pages by: 'next' before a step ends, 'cam'
// before a security-cam beat changes.
function getPressed({
  cover,
  film,
  index,
  pending,
  settling,
  startedAt,
  steps,
}) {
  if (!film || cover || pending || settling || startedAt === null) return null;
  const step = steps[index];
  const elapsed = (performance.now() - startedAt) / 1000;
  if (step.beats && step.each && !step.text) {
    for (let beat = 1; beat < step.beats.length; beat += 1) {
      if (pressedAt(elapsed, beat * step.each)) return 'cam';
    }
    return null;
  }
  if (index === steps.length - 1) return null;
  return pressedAt(elapsed, step.film) ? 'next' : null;
}

export default function useFilmPress(film) {
  const [pressed, setPressed] = useState(null);

  useEffect(() => {
    if (!film) return undefined;
    let frame = 0;
    let last = null;
    const tick = () => {
      const now = getPressed(useStoryStore.getState());
      if (now !== last) {
        last = now;
        setPressed(now);
      }
      frame = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(frame);
  }, [film]);

  return pressed;
}
