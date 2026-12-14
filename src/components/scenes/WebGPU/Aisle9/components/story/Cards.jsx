import React, { memo } from 'react';

import useSceneAudioStore from '@store/useSceneAudioStore';
import { imageFile } from '@utils/appUtils';

import useStoryStore from '../../hooks/useStoryStore';

export const TitleCard = memo(function TitleCard({ film }) {
  const next = useStoryStore((state) => state.next);
  const audioEnabled = useSceneAudioStore((state) => state.audioEnabled);
  const toggleAudio = useSceneAudioStore((state) => state.toggleAudio);

  return (
    <div className="story-card story-card-title" data-film={film}>
      <img
        alt="Aisle 9"
        src={imageFile('aisle9/Aisle9LogoWide-transparent.png')}
      />
      {film ? null : (
        <div className="story-menu">
          <button type="button" data-primary onClick={next}>
            Clock in
          </button>
          <button type="button" onClick={toggleAudio}>
            Sound: {audioEnabled ? 'on' : 'off'}
          </button>
        </div>
      )}
    </div>
  );
});

export const EndCard = memo(function EndCard({ film }) {
  const request = useStoryStore((state) => state.request);

  return (
    <div className="story-card story-card-end">
      <img
        alt="Aisle 9, now hiring"
        src={imageFile('aisle9/Aisle9Logo-NowHiring.png')}
      />
      {film ? null : (
        <div className="story-menu">
          <button type="button" data-primary onClick={() => request(0)}>
            Work another shift
          </button>
        </div>
      )}
    </div>
  );
});
