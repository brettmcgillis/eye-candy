import React, { memo, useEffect, useRef } from 'react';

import { cue } from '../../hooks/useStoryAudio';
import useStoryStore from '../../hooks/useStoryStore';

const LETTERS_PER_SECOND = 34;
const BLIP_EVERY = 3;

// Types its line out on the story clock. The whole line is always laid out,
// with the untyped part hidden, so words never jump to a new row mid-type.
const DialogBox = memo(function DialogBox({ film, text }) {
  const shownRef = useRef(null);
  const restRef = useRef(null);
  const revealed = useStoryStore((state) => state.revealed);

  useEffect(() => {
    let frame = 0;
    let typed = -1;
    const tick = () => {
      const state = useStoryStore.getState();
      const seconds = state.startedAt
        ? (performance.now() - state.startedAt) / 1000
        : 0;
      const count = state.revealed
        ? text.length
        : Math.min(Math.floor(seconds * LETTERS_PER_SECOND), text.length);
      if (count !== typed && shownRef.current) {
        shownRef.current.textContent = text.slice(0, count);
        restRef.current.textContent = text.slice(count);
        if (
          count > 0 &&
          !state.revealed &&
          Math.floor(count / BLIP_EVERY) !== Math.floor(typed / BLIP_EVERY)
        )
          cue('blip');
        typed = count;
      }
      if (count === text.length) {
        if (!state.revealed) state.reveal();
        return;
      }
      frame = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(frame);
  }, [text]);

  return (
    <div className="story-dialog" role="status" aria-label={text}>
      <p aria-hidden="true">
        <span ref={shownRef} />
        <span ref={restRef} className="story-dialog-rest" />
      </p>
      {revealed && !film ? (
        <span className="story-dialog-more" aria-hidden="true">
          ▼
        </span>
      ) : null}
    </div>
  );
});

export default DialogBox;
