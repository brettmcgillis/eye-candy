import React, { memo } from 'react';
import { FaVolumeUp } from 'react-icons/fa';

import { AudioToggleButton } from '@app/scaffold/overlay/components/AudioToggle';
import OverlayIconButton from '@app/scaffold/overlay/components/OverlayIconButton';

import useStoryStore from '../../hooks/useStoryStore';
import useFilmPress from './useFilmPress';

const ReaderNav = memo(function ReaderNav({ film }) {
  const index = useStoryStore((state) => state.index);
  const next = useStoryStore((state) => state.next);
  const back = useStoryStore((state) => state.back);
  const pressed = useFilmPress(film) === 'next';

  return (
    <div className="story-nav">
      <button type="button" disabled={index <= 1} onClick={back}>
        ◀ Back
      </button>
      {film ? (
        <OverlayIconButton icon={FaVolumeUp} label="Mute audio" active />
      ) : (
        <AudioToggleButton />
      )}
      <button type="button" data-primary data-pressed={pressed} onClick={next}>
        Next ▶
      </button>
    </div>
  );
});

export default ReaderNav;
