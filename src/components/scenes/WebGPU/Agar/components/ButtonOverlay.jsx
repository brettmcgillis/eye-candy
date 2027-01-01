import React, { memo } from 'react';
import {
  PiArrowCounterClockwise,
  PiArrowsOutCardinal,
  PiCircleHalfFill,
  PiEraser,
  PiEyedropper,
  PiPauseFill,
  PiPlayFill,
  PiShuffle,
  PiTrash,
} from 'react-icons/pi';

import OverlayIconButton from '@app/scaffold/overlay/components/OverlayIconButton';
import SceneButtonBar from '@app/scaffold/overlay/components/SceneButtonBar';

import { cultures } from '../utils/speciesPalette';
import './dock.css';

const tools = [
  ['Scrape', PiEraser],
  ['Drop blocker', PiCircleHalfFill],
  ['Drop nutrient', PiEyedropper],
  ['Orbit', PiArrowsOutCardinal],
];
function ButtonOverlay({
  under,
  tool,
  choose,
  paused,
  toggle,
  clear,
  restart,
  speed,
  setSpeed,
  reseed,
}) {
  return (
    <SceneButtonBar datasetKey="agarOverlayPortal">
      {!under &&
        cultures.map(([name, tint], i) => (
          <button
            key={name}
            type="button"
            className="culture"
            style={{ backgroundColor: tint }}
            aria-pressed={tool === i}
            title={`Inoculate · ${name}`}
            aria-label={name}
            onClick={() => choose(i)}
          />
        ))}
      {!under &&
        tools.map(([name, icon], i) => (
          <OverlayIconButton
            key={name}
            icon={icon}
            label={name}
            active={tool === i + 5}
            onClick={() => choose(i + 5)}
          />
        ))}
      <OverlayIconButton
        icon={paused ? PiPlayFill : PiPauseFill}
        label={paused ? 'Play' : 'Pause'}
        active={paused}
        onClick={toggle}
      />
      <button
        type="button"
        title="Growth speed"
        className="speed"
        onClick={() => setSpeed(speed >= 16 ? 0.25 : speed * 4)}
      >
        {speed}×
      </button>
      <OverlayIconButton
        icon={PiArrowCounterClockwise}
        label="Restart same seed"
        onClick={restart}
      />
      {!under && (
        <OverlayIconButton icon={PiTrash} label="Fresh dish" onClick={clear} />
      )}
      <OverlayIconButton icon={PiShuffle} label="Reseed" onClick={reseed} />
    </SceneButtonBar>
  );
}
export default memo(ButtonOverlay);
