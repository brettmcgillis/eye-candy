export default function createStory() {
  const listeners = new Set();
  const story = {
    beat: 'crew',
    set(beat) {
      if (beat === story.beat) return;
      story.beat = beat;
      listeners.forEach((fn) => fn());
    },
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
  return story;
}
