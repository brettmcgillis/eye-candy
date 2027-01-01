import React, { memo } from 'react';
import {
  FaArrowUp,
  FaBone,
  FaCube,
  FaDice,
  FaEraser,
  FaHandPaper,
  FaPause,
  FaPen,
  FaPlay,
  FaRedo,
  FaSkull,
  FaTooth,
  FaTrashAlt,
  FaUndo,
  FaVolumeMute,
  FaVolumeUp,
} from 'react-icons/fa';
import { MdCompareArrows, MdFlip } from 'react-icons/md';

import OverlayPortal from '@app/scaffold/overlay/components/OverlayPortal';

const DOCK_WRAP_STYLE = {
  position: 'fixed',
  left: '50%',
  bottom: '18px',
  transform: 'translateX(-50%)',
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  gap: '8px',
  zIndex: 40,
  pointerEvents: 'none',
  fontFamily:
    '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
  userSelect: 'none',
};

const ROW_STYLE = {
  display: 'flex',
  alignItems: 'center',
  gap: '4px',
  padding: '5px 7px',
  borderRadius: '999px',
  background: 'rgba(18, 21, 27, 0.78)',
  backdropFilter: 'blur(20px) saturate(1.4)',
  WebkitBackdropFilter: 'blur(20px) saturate(1.4)',
  border: '1px solid rgba(255, 255, 255, 0.13)',
  boxShadow: '0 10px 30px rgba(0, 0, 0, 0.45)',
  pointerEvents: 'auto',
};

const DIVIDER_STYLE = {
  width: '1px',
  height: '20px',
  background: 'rgba(255, 255, 255, 0.14)',
  margin: '0 3px',
};

function pillButtonStyle(active, disabled = false) {
  let color = 'rgba(235, 232, 224, 0.88)';
  if (active) color = '#14171c';
  else if (disabled) color = 'rgba(229, 231, 235, 0.32)';
  return {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '5px',
    height: '30px',
    padding: '0 10px',
    borderRadius: '999px',
    border: 'none',
    background: active ? 'rgba(235, 224, 201, 0.94)' : 'transparent',
    color,
    fontSize: '12px',
    fontWeight: active ? 600 : 500,
    cursor: disabled ? 'default' : 'pointer',
    transition: 'background 0.14s ease, color 0.14s ease',
  };
}

const BRUSH_BUTTONS = [
  { id: 'spine', label: 'Spine', Icon: FaBone, keyHint: '1' },
  { id: 'marrow', label: 'Marrow', Icon: FaSkull, keyHint: '2' },
  { id: 'dentition', label: 'Teeth', Icon: FaTooth, keyHint: '3' },
  { id: 'phalanges', label: 'Hands', Icon: FaHandPaper, keyHint: '4' },
];

const TOOL_BUTTONS = [
  { id: 'draw', label: 'Draw', Icon: FaPen },
  { id: 'raise', label: 'Raise', Icon: FaArrowUp },
  { id: 'erase', label: 'Erase', Icon: FaEraser },
  { id: 'slide', label: 'Slide', Icon: MdCompareArrows },
  { id: 'orbit', label: 'Orbit', Icon: FaCube },
];

function ButtonOverlay({
  brush,
  brushSize,
  canRedo,
  canUndo,
  clearTray,
  mirror,
  playing,
  redo,
  setBrush,
  setBrushSize,
  setMirror,
  setPlaying,
  setSoundEnabled,
  setTool,
  shuffle,
  soundEnabled,
  tool,
  undo,
}) {
  return (
    <OverlayPortal datasetKey="ossuarySculptDock">
      <div style={DOCK_WRAP_STYLE}>
        {/* Brushes + Mirror + Brush Size */}
        <div style={ROW_STYLE}>
          {BRUSH_BUTTONS.map(({ id, label, Icon, keyHint }) => {
            const active = brush === id;
            return (
              <button
                key={id}
                type="button"
                title={`${label} brush (${keyHint})`}
                style={pillButtonStyle(active)}
                onClick={() => {
                  if (active) shuffle();
                  else setBrush(id);
                  if (tool === 'orbit') setTool('draw');
                }}
              >
                <Icon size={12} />
                <span>{label}</span>
              </button>
            );
          })}

          <div style={DIVIDER_STYLE} />

          <button
            type="button"
            title="Mirror symmetry (X)"
            style={pillButtonStyle(mirror)}
            onClick={() => setMirror((m) => !m)}
          >
            <MdFlip size={14} />
            <span>Mirror</span>
          </button>

          <div style={DIVIDER_STYLE} />

          <label
            htmlFor="ossuary-brush-size"
            title="Brush radius ([ / ])"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '0 6px',
              color: 'rgba(235, 232, 224, 0.78)',
              fontSize: '11px',
            }}
          >
            <span>Size</span>
            <input
              id="ossuary-brush-size"
              type="range"
              min={0.22}
              max={0.95}
              step={0.02}
              value={brushSize}
              onChange={(e) => setBrushSize(Number(e.target.value))}
              style={{
                width: '74px',
                accentColor: '#ebe0c9',
                cursor: 'pointer',
              }}
            />
          </label>
        </div>

        {/* Sculpt Tools + Play + Undo/Redo + Shuffle + Sound + Clear */}
        <div style={ROW_STYLE}>
          {TOOL_BUTTONS.map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              title={
                id === 'orbit'
                  ? 'Orbit camera (O or hold Space)'
                  : `${label} tool`
              }
              style={pillButtonStyle(tool === id)}
              onClick={() => setTool(id)}
            >
              <Icon size={12} />
              <span>{label}</span>
            </button>
          ))}

          <div style={DIVIDER_STYLE} />

          <button
            type="button"
            title="Play / Pause bone slide (P)"
            style={pillButtonStyle(playing)}
            onClick={() => setPlaying((p) => !p)}
          >
            {playing ? <FaPause size={11} /> : <FaPlay size={11} />}
            <span>{playing ? 'Pause' : 'Play'}</span>
          </button>

          <button
            type="button"
            title="Undo (Cmd/Ctrl+Z)"
            disabled={!canUndo}
            style={pillButtonStyle(false, !canUndo)}
            onClick={undo}
          >
            <FaUndo size={11} />
          </button>

          <button
            type="button"
            title="Redo (Cmd/Ctrl+Shift+Z)"
            disabled={!canRedo}
            style={pillButtonStyle(false, !canRedo)}
            onClick={redo}
          >
            <FaRedo size={11} />
          </button>

          <button
            type="button"
            title="Shuffle bone packing (R)"
            style={pillButtonStyle(false)}
            onClick={shuffle}
          >
            <FaDice size={13} />
          </button>

          <button
            type="button"
            title={soundEnabled ? 'Mute bone audio' : 'Enable bone audio'}
            style={pillButtonStyle(soundEnabled)}
            onClick={() => setSoundEnabled((s) => !s)}
          >
            {soundEnabled ? (
              <FaVolumeUp size={12} />
            ) : (
              <FaVolumeMute size={12} />
            )}
          </button>

          <button
            type="button"
            title="Clear surgical tray"
            style={pillButtonStyle(false)}
            onClick={clearTray}
          >
            <FaTrashAlt size={11} />
          </button>
        </div>
      </div>
    </OverlayPortal>
  );
}

export default memo(ButtonOverlay);
