import PRESETS from '../presets/presets';
import useStoryBeat from './useStoryBeat';

const CREW = { ...PRESETS['Back Alley'], r1RotY: -1.6 };
const CASTS = {
  crew: CREW,
  find: {
    ...CREW,
    r1Pose: 'standing-singleFrame',
    r1Weapon: 'gun',
    r1Reach: 'inspect',
  },
};
const FADES = { find: 0.9 };

export default function useStoryCast(enabled, config, story) {
  const beat = useStoryBeat(story);
  if (!enabled) return { cast: config, fade: 0 };
  return { cast: CASTS[beat] ?? config, fade: FADES[beat] ?? 0 };
}
