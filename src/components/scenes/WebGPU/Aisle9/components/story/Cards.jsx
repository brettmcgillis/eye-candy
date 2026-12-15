import React, { memo } from 'react';

import useSceneAudioStore from '@store/useSceneAudioStore';
import { imageFile } from '@utils/appUtils';

import useStoryStore from '../../hooks/useStoryStore';
import useFilmPress from './useFilmPress';

const SIGNS = {
  end: { alt: 'Aisle 9, now hiring', src: 'aisle9/Aisle9Logo-NowHiring.png' },
  title: { alt: 'Aisle 9', src: 'aisle9/Aisle9Logo.png' },
};

// Opening and closing signs share one size and place so they read as a pair.
const SignCard = memo(function SignCard({ children, sign }) {
  const { alt, src } = SIGNS[sign];

  return (
    <div className="story-card">
      <img alt={alt} src={imageFile(src)} />
      <div className="story-menu">{children}</div>
    </div>
  );
});

export const TitleCard = memo(function TitleCard({ film }) {
  const next = useStoryStore((state) => state.next);
  const audioEnabled = useSceneAudioStore((state) => state.audioEnabled);
  const toggleAudio = useSceneAudioStore((state) => state.toggleAudio);
  const pressed = useFilmPress(film) === 'next';

  return (
    <SignCard sign="title">
      <button type="button" data-primary data-pressed={pressed} onClick={next}>
        Clock in
      </button>
      <button type="button" onClick={toggleAudio}>
        Sound: {film || audioEnabled ? 'on' : 'off'}
      </button>
    </SignCard>
  );
});

export const EndCard = memo(function EndCard() {
  const request = useStoryStore((state) => state.request);

  return (
    <SignCard sign="end">
      <button type="button" data-primary onClick={() => request(0)}>
        Work another shift
      </button>
    </SignCard>
  );
});
