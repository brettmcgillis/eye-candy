import React, { memo } from 'react';

import isMobileDevice from '@utils/isMobileDevice';

import useStoryStore from '../../hooks/useStoryStore';
import FindCard from './FindCard';
import Thumbstick from './Thumbstick';

const WALK_HINT = isMobileDevice()
  ? 'Stick to walk and turn. Drag to look.'
  : 'WASD to walk. Drag to look.';

const ExplorePanel = memo(function ExplorePanel({ moment }) {
  const checked = useStoryStore((state) => state.checked);
  const find = useStoryStore((state) => state.find);
  const openFind = useStoryStore((state) => state.openFind);
  const goalDone = useStoryStore((state) => state.goalDone);
  const index = useStoryStore((state) => state.index);
  const request = useStoryStore((state) => state.request);
  const turnFeed = useStoryStore((state) => state.turnFeed);
  const cams = moment.explore === 'cams';

  if (find === 'open') return <FindCard />;

  return (
    <>
      <div className="story-goal">
        <strong>{goalDone && !cams ? 'All clear' : moment.goal}</strong>
        {moment.checkpoints ? (
          <ul>
            {moment.checkpoints.map(({ label }, i) => (
              <li key={label} data-done={checked.includes(i)}>
                {label}
              </li>
            ))}
          </ul>
        ) : null}
        <span>
          {cams ? (goalDone && 'What is that?') || moment.label : WALK_HINT}
        </span>
        {moment.aside ? <span>{moment.aside}</span> : null}
      </div>
      <div className="story-actions">
        {find === 'near' ? (
          <button type="button" data-primary onClick={openFind}>
            Inspect dumpster
          </button>
        ) : null}
        {cams ? (
          <>
            <button type="button" onClick={() => turnFeed(-1)}>
              ◀ Cam
            </button>
            <button type="button" onClick={() => turnFeed(1)}>
              Cam ▶
            </button>
          </>
        ) : null}
        <button
          type="button"
          data-primary={goalDone}
          onClick={() => request(index + 1)}
        >
          {goalDone ? 'Continue' : 'Skip'}
        </button>
      </div>
      {!cams && isMobileDevice() ? <Thumbstick /> : null}
    </>
  );
});

export default ExplorePanel;
