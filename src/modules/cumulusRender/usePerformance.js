import { useEffect, useMemo, useState } from 'react';

import { addEffect, flushSync, useThree } from '@react-three/fiber';

import { performanceCue, performanceLook } from '@modules/cumulus';

import { isPerforming, performanceTime } from './clayMoments';

const IDLE = { cue: null, start: 0 };

// The controls with the performance's current colours and front laid over them.
// Commits before the frame, so a stepped capture never shows the last cue.
export default function usePerformance(controls) {
  const [playing, setPlaying] = useState(IDLE);
  const clock = useThree((state) => state.clock);
  const performing = isPerforming(controls);

  useEffect(() => {
    if (!performing) {
      setPlaying(IDLE);
      return undefined;
    }
    let shown = IDLE;
    // Runs ahead of the frame: unmounting mid-frame would leave the frame
    // callbacks of whatever left the scene running on empty refs.
    return addEffect(() => {
      const now = clock.elapsedTime;
      const start = shown === IDLE || shown.start > now ? now : shown.start;
      const t = performanceTime(
        {
          claymation: true,
          clayPerformance: true,
          performanceStart: start,
        },
        clock
      );
      const cue = performanceCue(t);
      if (cue === shown.cue && start === shown.start) return;
      shown = { cue, start };
      flushSync(() => setPlaying(shown));
    });
  }, [performing, clock]);

  return useMemo(
    () =>
      performing
        ? {
            ...controls,
            ...performanceLook(playing.cue ?? 0),
            performanceStart: playing.start,
          }
        : controls,
    [controls, performing, playing]
  );
}
