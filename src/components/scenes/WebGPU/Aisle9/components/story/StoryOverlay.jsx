import React, { memo, useEffect } from 'react';

import { AudioToggleButton } from '@app/scaffold/overlay/components/AudioToggle';
import OverlayPortal from '@app/scaffold/overlay/components/OverlayPortal';

import useStoryStore from '../../hooks/useStoryStore';
import { EndCard, TitleCard } from './Cards';
import Cover from './Cover';
import DialogBox from './DialogBox';
import ExplorePanel from './ExplorePanel';
import './story.css';

const CAMS_FOUND_MS = 1200;

function useStoryKeys(moment) {
  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.target?.tagName === 'BUTTON' && event.key === 'Enter') return;
      const story = useStoryStore.getState();
      const { index, next, back, request, turnFeed } = story;
      const turning = moment.explore === 'cams';
      if (story.find === 'open') {
        if (event.key === 'Escape') story.closeFind();
        return;
      }
      if (story.find === 'near' && ['e', 'E', 'Enter'].includes(event.key)) {
        event.preventDefault();
        story.openFind();
        return;
      }
      if (event.key === 'Enter') {
        if (moment.explore) request(index + 1);
        else next();
      } else if (moment.explore === 'walk') {
        if (event.key === 'Backspace') back();
      } else if (event.key === 'ArrowRight') {
        if (turning) turnFeed(1);
        else next();
      } else if (event.key === 'ArrowLeft') {
        if (turning) turnFeed(-1);
        else back();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [moment]);
}

const StoryOverlay = memo(function StoryOverlay({ moment }) {
  const cover = useStoryStore((state) => state.cover);
  const film = useStoryStore((state) => state.film);
  const index = useStoryStore((state) => state.index);
  const next = useStoryStore((state) => state.next);
  const back = useStoryStore((state) => state.back);
  const finishGoal = useStoryStore((state) => state.finishGoal);
  useStoryKeys(moment);

  const spotted =
    moment.explore === 'cams' && moment.label.startsWith('CAM') && !cover;
  useEffect(() => {
    if (!spotted) return undefined;
    const timer = setTimeout(finishGoal, CAMS_FOUND_MS);
    return () => clearTimeout(timer);
  }, [finishGoal, spotted]);

  const reading = Boolean(moment.text);

  return (
    <OverlayPortal datasetKey="aisle9Story">
      <div className="story" data-film={film}>
        <Cover kind={cover} />
        {reading && !film ? <div className="story-tap" onClick={next} /> : null}
        {moment.kind === 'title' ? <TitleCard film={film} /> : null}
        {moment.kind === 'end' ? <EndCard film={film} /> : null}
        {reading ? (
          <div className="story-reader">
            <DialogBox key={moment.id} film={film} text={moment.text} />
            {film ? null : (
              <div className="story-nav">
                <button type="button" disabled={index <= 1} onClick={back}>
                  ◀ Back
                </button>
                <AudioToggleButton />
                <button type="button" data-primary onClick={next}>
                  Next ▶
                </button>
              </div>
            )}
          </div>
        ) : null}
        {moment.explore ? <ExplorePanel moment={moment} /> : null}
      </div>
    </OverlayPortal>
  );
});

export default StoryOverlay;
