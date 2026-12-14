import { memo, useEffect, useRef } from 'react';

import { useFrame } from '@react-three/fiber';

import useStoryStore from '../../hooks/useStoryStore';

const COVER_MS = { black: 240, splice: 30, static: 110 };
const SETTLE_FRAMES = { black: 4, splice: 2, static: 4 };
// On the site, beats hold longer than they do in the video.
const SITE_BEAT = 1.6;

const smooth = (t) => t * t * (3 - 2 * t);

function getHoleSize({ film = 4, hole }, elapsed) {
  if (!hole) return 1;
  const { delay = 0, from, to } = hole;
  const t = Math.min(Math.max(elapsed - delay, 0) / (film - delay), 1);
  return from + (to - from) * smooth(t);
}

// Runs the story's clock: holds a cover until the next look is drawing, walks
// a step through its beats, sizes the black hole, and in film mode turns the
// pages itself.
const Director = memo(function Director({ holeRef, moment }) {
  const settledRef = useRef(0);

  useEffect(() => {
    settledRef.current = 0;
  }, [moment]);

  useFrame(() => {
    const story = useStoryStore.getState();
    const { beat, cover, film, index, pending, settling, startedAt, steps } =
      story;
    const now = performance.now();

    if (pending) {
      if (now - pending.since >= (COVER_MS[cover] ?? 0)) story.commit();
      return;
    }
    if (settling || startedAt === null) {
      settledRef.current += 1;
      if (!cover || settledRef.current >= SETTLE_FRAMES[cover]) story.begin();
      return;
    }

    const step = steps[index];
    const elapsed = (now - startedAt) / 1000;
    if (film && elapsed >= step.film) {
      if (index === steps.length - 1) document.body.dataset.storyDone = '1';
      else story.request(index + 1);
      return;
    }
    if (step.beats && step.each) {
      const due = film
        ? Math.min(Math.floor(elapsed / step.each), step.beats.length - 1)
        : Math.floor(elapsed / (step.each * SITE_BEAT)) % step.beats.length;
      if (due !== beat) story.request(index, due);
    }
  });

  useFrame(() => {
    const group = holeRef.current;
    if (!group) return;
    const { startedAt } = useStoryStore.getState();
    const elapsed = startedAt ? (performance.now() - startedAt) / 1000 : 0;
    const size = getHoleSize(moment, elapsed);
    group.visible = size > 0.001;
    group.scale.setScalar(Math.max(size, 0.001));
  });

  return null;
});

export default Director;
