import { useSyncExternalStore } from 'react';

export default function useStoryBeat(story) {
  return useSyncExternalStore(story.subscribe, () => story.beat);
}
