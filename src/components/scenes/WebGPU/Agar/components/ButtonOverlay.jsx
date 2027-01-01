import React, { memo, useEffect, useState } from 'react';
import {
  PiArrowCounterClockwise,
  PiArrowsOutCardinal,
  PiCircleHalfFill,
  PiEraser,
  PiEyedropper,
  PiPauseFill,
  PiPlayFill,
  PiShuffle,
  PiTextT,
  PiTrash,
} from 'react-icons/pi';

import OverlayIconButton from '@app/scaffold/overlay/components/OverlayIconButton';
import SceneButtonBar from '@app/scaffold/overlay/components/SceneButtonBar';
import {
  MESSAGE_SPECIES_OPTIONS,
  isMessageLayout,
} from '@modules/agarPatterns';

import { cultures } from '../utils/speciesPalette';
import './dock.css';

const tools = [
  ['Scrape', PiEraser],
  ['Drop blocker', PiCircleHalfFill],
  ['Drop nutrient', PiEyedropper],
  ['Orbit', PiArrowsOutCardinal],
];

const MESSAGE_MODES = [
  ['message-grown', 'Grown'],
  ['message-grow', 'Timelapse'],
  ['message-scraped', 'Scraped'],
];

const MIXED_SWATCH =
  'conic-gradient(#64b99f 0 90deg, #ffce9b 90deg 180deg, #292433 180deg 270deg, #de304a 270deg 360deg)';

const MESSAGE_SWATCHES = [
  ...cultures.slice(0, 4).map(([name, tint]) => [name, tint]),
  ['Mixed', MIXED_SWATCH],
];

const TEXT_TOOL = 9;
const ORBIT_TOOL = 8;

function normalizeMessage(value) {
  return (value || 'ALIVE').replace(/\|/gu, '\n');
}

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
  layout,
  message,
  messageSpecies,
  applyMessage,
}) {
  const composerOpen = !under && tool === TEXT_TOOL;
  const [draft, setDraft] = useState(() => normalizeMessage(message));
  const [mode, setMode] = useState(
    isMessageLayout(layout) ? layout : 'message-grown'
  );
  const [species, setSpecies] = useState(
    messageSpecies || MESSAGE_SPECIES_OPTIONS[0]
  );

  useEffect(() => {
    if (message) setDraft(normalizeMessage(message));
  }, [message]);

  useEffect(() => {
    if (isMessageLayout(layout)) setMode(layout);
  }, [layout]);

  useEffect(() => {
    if (messageSpecies) setSpecies(messageSpecies);
  }, [messageSpecies]);

  useEffect(() => {
    if (!composerOpen) return undefined;
    const onWindowKey = (e) => {
      if (e.key === 'Escape') choose(ORBIT_TOOL);
    };
    window.addEventListener('keydown', onWindowKey);
    return () => window.removeEventListener('keydown', onWindowKey);
  }, [composerOpen, choose]);

  function submitDraft() {
    const cleaned = draft.trim() || 'AGAR';
    setDraft(cleaned);
    applyMessage(cleaned, mode, species);
  }

  function handleSubmit(e) {
    e.preventDefault();
    submitDraft();
  }

  return (
    <SceneButtonBar datasetKey="agarOverlayPortal">
      {composerOpen && (
        <form className="message-popover" onSubmit={handleSubmit}>
          <textarea
            className="message-input"
            rows={2}
            value={draft}
            placeholder="Type a message…"
            maxLength={48}
            // eslint-disable-next-line jsx-a11y/no-autofocus
            autoFocus
            onKeyDown={(e) => {
              e.stopPropagation();
              if (e.key === 'Escape') {
                choose(ORBIT_TOOL);
              } else if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                e.preventDefault();
                submitDraft();
              }
            }}
            onChange={(e) => setDraft(e.target.value)}
          />
          <div className="message-row">
            <div className="message-modes" role="group" aria-label="Text style">
              {MESSAGE_MODES.map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  className="message-chip"
                  aria-pressed={mode === id}
                  onClick={() => setMode(id)}
                >
                  {label}
                </button>
              ))}
            </div>
            {mode !== 'message-scraped' && (
              <div
                className="message-swatches"
                role="group"
                aria-label="Message culture"
              >
                {MESSAGE_SWATCHES.map(([name, background]) => (
                  <button
                    key={name}
                    type="button"
                    className="culture"
                    style={{ background }}
                    aria-pressed={species === name}
                    title={name}
                    aria-label={name}
                    onClick={() => setSpecies(name)}
                  />
                ))}
              </div>
            )}
            <button type="submit" className="message-apply">
              Grow
            </button>
          </div>
        </form>
      )}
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
      {!under && (
        <OverlayIconButton
          icon={PiTextT}
          label="Write message"
          active={tool === TEXT_TOOL}
          onClick={() => choose(tool === TEXT_TOOL ? ORBIT_TOOL : TEXT_TOOL)}
        />
      )}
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
