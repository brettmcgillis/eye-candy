import React, { memo } from 'react';

import useStoryStore from '../../hooks/useStoryStore';
import useFilmPress from './useFilmPress';

const CamButtons = memo(function CamButtons({ film = false }) {
  const turnFeed = useStoryStore((state) => state.turnFeed);
  const pressed = useFilmPress(film) === 'cam';

  return (
    <>
      <button type="button" onClick={() => turnFeed(-1)}>
        ◀ Cam
      </button>
      <button type="button" data-pressed={pressed} onClick={() => turnFeed(1)}>
        Cam ▶
      </button>
    </>
  );
});

export default CamButtons;
