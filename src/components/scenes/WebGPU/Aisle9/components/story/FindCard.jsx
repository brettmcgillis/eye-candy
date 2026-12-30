import React, { memo, useEffect, useRef } from 'react';

import useStoryStore from '../../hooks/useStoryStore';
import Cartridge from './Cartridge';

const GAME_URL = `${import.meta.env.BASE_URL}dumpsterFire?preset=DumpsterFire64`;

// What turns up in the dumpster out back.
const FindCard = memo(function FindCard() {
  const closeFind = useStoryStore((state) => state.closeFind);
  const playRef = useRef(null);

  useEffect(() => {
    playRef.current?.focus({ preventScroll: true });
  }, []);

  return (
    <div className="story-find" role="dialog" aria-label="You found a game">
      <Cartridge />
      <p>You found DumpsterFire64! It still smells a bit. Play it?</p>
      <div className="story-find-actions">
        <button type="button" onClick={closeFind}>
          Put it back
        </button>
        <a
          ref={playRef}
          className="story-link"
          href={GAME_URL}
          onClick={closeFind}
          rel="noreferrer"
          target="_blank"
        >
          Play
        </a>
      </div>
    </div>
  );
});

export default FindCard;
