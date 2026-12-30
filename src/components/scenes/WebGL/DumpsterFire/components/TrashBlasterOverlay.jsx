import React, { memo, useEffect, useRef } from 'react';
import { LuPause, LuRotateCcw } from 'react-icons/lu';

import { AudioToggleButton } from '@app/scaffold/overlay/components/AudioToggle';
import OverlayIconButton from '@app/scaffold/overlay/components/OverlayIconButton';
import OverlayPortal from '@app/scaffold/overlay/components/OverlayPortal';
import SceneButtonBar from '@app/scaffold/overlay/components/SceneButtonBar';

import useArcade, {
  medalTier,
  playArcadeSound,
  recordFor,
  roundValue,
} from '../hooks/useArcade';
import useGame from '../hooks/useGame';
import useGamepadMenu from '../hooks/useGamepadMenu';
import ArcadeMenu from './ArcadeMenu';
import ClearTrashButton from './ClearTrashButton';
import Roster, { Portrait } from './Roster';
import ShootTrashButton from './ShootTrashButton';
import './game.css';

const METER_SEGMENTS = 12;

function formatCountdown(totalSeconds) {
  const clamped = Math.max(0, Math.ceil(totalSeconds));
  const mins = Math.floor(clamped / 60);
  const secs = String(clamped % 60).padStart(2, '0');
  return `${mins}:${secs}`;
}

const N64UiFilterDefs = memo(function N64UiFilterDefs() {
  return (
    <svg className="df-svg-defs" aria-hidden="true" focusable="false">
      <defs>
        <filter id="df-n64-vi" x="-4%" y="-4%" width="108%" height="108%">
          <feGaussianBlur stdDeviation="0.55 0.25" result="soft" />
          <feComponentTransfer in="soft" result="quant">
            <feFuncR
              type="discrete"
              tableValues="0 0.067 0.133 0.2 0.267 0.333 0.4 0.467 0.533 0.6 0.667 0.733 0.8 0.867 0.933 1"
            />
            <feFuncG
              type="discrete"
              tableValues="0 0.067 0.133 0.2 0.267 0.333 0.4 0.467 0.533 0.6 0.667 0.733 0.8 0.867 0.933 1"
            />
            <feFuncB
              type="discrete"
              tableValues="0 0.067 0.133 0.2 0.267 0.333 0.4 0.467 0.533 0.6 0.667 0.733 0.8 0.867 0.933 1"
            />
          </feComponentTransfer>
          <feColorMatrix in="quant" type="saturate" values="1.08" />
        </filter>
      </defs>
    </svg>
  );
});

const DangerMeter = memo(function DangerMeter({ load, total, danger }) {
  const max = total || METER_SEGMENTS;
  const filled = Math.round((load / max) * METER_SEGMENTS);
  return (
    <div className="df-meter-wrap" data-danger={danger}>
      <div
        className="df-meter"
        role="meter"
        aria-label="Street capacity"
        aria-valuemin={0}
        aria-valuemax={max}
        aria-valuenow={load}
      >
        {Array.from({ length: METER_SEGMENTS }, (_, i) => {
          let zone = 'safe';
          if (i >= 8) zone = 'hot';
          else if (i >= 4) zone = 'warn';
          return (
            <span
              key={i}
              className="df-seg"
              data-zone={zone}
              data-on={i < filled}
            />
          );
        })}
      </div>
      {danger && <span className="df-danger-tag">DANGER!</span>}
    </div>
  );
});

const Scorecard = memo(function Scorecard({ challenges, holeShots }) {
  if (!challenges?.length || !holeShots?.length) return null;
  return (
    <div className="df-scorecard" aria-label="Trick shot scorecard">
      {challenges.map((stage, i) => {
        const thrown = holeShots[i] ?? 0;
        const par = stage.par ?? 2;
        const diff = thrown - par;
        let tone = 'par';
        if (diff < 0) tone = 'under';
        else if (diff > 0) tone = 'over';
        return (
          <div key={stage.name} className="df-hole" data-tone={tone}>
            <span>{i + 1}</span>
            <b>{thrown || '–'}</b>
            <small>{stage.short ?? stage.name}</small>
          </div>
        );
      })}
    </div>
  );
});

const GamePanel = memo(function GamePanel() {
  const resultFooterRef = useRef(null);
  const state = useGame();
  const {
    mode,
    lit,
    toggleMenu,
    toggleLid,
    start,
    menu,
    finished,
    countdown,
    newRecord,
    callout,
    holeShots,
    feedback,
    score,
    shots,
    strikes,
    currentItem,
    nextItem,
    leftLidOpen,
    rightLidOpen,
    seconds,
    load,
    total,
  } = state;

  useGamepadMenu({
    active: Boolean(mode && !menu),
    onStart: toggleMenu,
    onMove: (dir) => {
      if (!finished || !resultFooterRef.current) return;
      const buttons = Array.from(resultFooterRef.current.children);
      if (!buttons.length) return;
      const step = dir === 'left' || dir === 'up' ? -1 : 1;
      const idx = buttons.indexOf(document.activeElement);
      buttons[
        idx < 0 ? 0 : (idx + step + buttons.length) % buttons.length
      ].focus();
    },
    onConfirm: () => {
      if (!finished) return;
      const focused = document.activeElement;
      if (focused?.tagName === 'BUTTON' && focused.closest?.('.df-result')) {
        focused.click();
      } else {
        resultFooterRef.current?.children?.[0]?.focus();
      }
    },
    onBack: () => {
      if (finished) toggleMenu();
    },
  });

  const challenge = mode?.challenges?.[score];
  let result = `${score} cleared${mode?.waves ? ` in ${seconds}s` : ''}`;
  if (mode?.challenges) result = `${score} tricks in ${shots} throws`;
  if (mode?.lineup) result = `${score} of ${total} bricks down`;
  if (mode?.tower) result = `${score.toFixed(1)}m peak · ${shots} dropped`;
  if (mode?.lids) result = `${score} pts in ${seconds}s`;

  if (menu) return <ArcadeMenu />;
  if (!mode) return null;
  if (finished) {
    const best = recordFor(mode);
    const tier = medalTier(mode, roundValue(state));
    const gold = tier === 'gold';
    const tierLabel = tier
      ? `★ ${tier[0].toUpperCase()}${tier.slice(1)} medal`
      : `Gold in ${mode.gold} ${mode.unit}${mode.challenges ? ' or less' : ''}`;
    return (
      <section className="df-result">
        {newRecord && (!mode.cleanup || mode.waves) && (
          <div className="df-new-record">NEW RECORD!</div>
        )}
        <small>
          {mode.name} {mode.level}
        </small>
        <strong>
          {(() => {
            if (mode.waves && !gold) return 'Street full!';
            if (mode.lids && strikes >= 3) return 'Blown up!';
            return mode.finish;
          })()}
        </strong>
        {tier && (
          <div
            className="df-medal-lg"
            data-tier={tier}
            aria-label={`${tier} medal`}
          >
            ★
          </div>
        )}
        <div role="status" className="df-result-stat">
          {result}
        </div>
        {mode.challenges && (
          <Scorecard challenges={mode.challenges} holeShots={holeShots} />
        )}
        <div className="df-record">
          {tierLabel}
          {!!best &&
            (!mode.cleanup || mode.waves) &&
            ` · Best ${best} ${mode.unit}`}
        </div>
        <footer ref={resultFooterRef}>
          <button
            type="button"
            className="df-btn-a"
            onClick={() => start(mode)}
          >
            <LuRotateCcw /> Again
          </button>
          <button type="button" className="df-btn-start" onClick={toggleMenu}>
            Games
          </button>
          <button type="button" className="df-btn-b" onClick={() => start()}>
            Free play
          </button>
        </footer>
      </section>
    );
  }

  const danger = Boolean(
    (mode.waves && total > 0 && load >= total - 2) ||
    ((mode.tower || mode.lids) && strikes >= 2)
  );

  return (
    <>
      {countdown !== null && (
        <div
          key={countdown}
          className="df-countdown"
          data-go={countdown === 'GO!'}
          role="status"
          aria-live="assertive"
        >
          {countdown}
        </div>
      )}
      {callout && (
        <div key={callout.id} className="df-callout" aria-live="polite">
          {callout.text}
        </div>
      )}
      {score > 0 && mode.cleanup && (
        <div key={score} className="df-pop">
          +1
        </div>
      )}
      <div className="df-hud" data-game={mode.id} data-danger={danger}>
        <div className="df-hud-left">
          <div className="df-hud-controls">
            <OverlayIconButton
              icon={LuPause}
              label="Pause and choose game"
              onClick={toggleMenu}
            />
            {!mode.lineup && !mode.tower && <AudioToggleButton />}
          </div>
          {mode.lineup && <Roster lineup={mode.lineup} shots={shots} />}
          {mode.tower && currentItem && (
            <div className="df-item-box df-tower-box">
              <div className="df-slot">
                <Portrait item={currentItem} spin />
              </div>
              {nextItem && (
                <div className="df-next">
                  <small>NEXT</small>
                  <Portrait item={nextItem} />
                </div>
              )}
            </div>
          )}
        </div>

        <div className="df-hud-center">
          <div className="df-banner">
            <strong>{challenge?.name ?? mode.name}</strong>
            {mode.waves && (
              <DangerMeter load={load} total={total} danger={danger} />
            )}
            {mode.tower && (
              <div className="df-tower-meta">
                <div className="df-strikes" aria-label="Spills remaining">
                  {[0, 1, 2].map((i) => (
                    <span key={i} className="df-strike" data-lost={i < strikes}>
                      {i < strikes ? '✕' : '●'}
                    </span>
                  ))}
                </div>
                <small className={lit ? 'df-lit-tag' : undefined}>
                  {lit ? 'ON FIRE!' : `Ignites at ${mode.igniteAt}m`}
                </small>
              </div>
            )}
            {mode.lids && (
              <div className="df-tower-meta">
                <span className="df-lid-pill" data-open={leftLidOpen}>
                  ← {leftLidOpen ? 'OPEN' : 'SHUT'}
                </span>
                <div className="df-strikes" aria-label="Lives remaining">
                  {[0, 1, 2].map((i) => (
                    <span key={i} className="df-strike" data-lost={i < strikes}>
                      {i < strikes ? '✕' : '●'}
                    </span>
                  ))}
                </div>
                <span className="df-lid-pill" data-open={rightLidOpen}>
                  {rightLidOpen ? 'OPEN' : 'SHUT'} →
                </span>
              </div>
            )}
            {!mode.waves && !mode.tower && !mode.lids && (
              <small aria-live="polite">
                {challenge ? challenge.hint : mode.hint}
              </small>
            )}
            {challenge && (
              <small className="df-feedback">
                {feedback || 'Pull back to aim · Release to throw'}
              </small>
            )}
          </div>
        </div>

        <div className="df-hud-right">
          <div className="df-counter">
            {challenge && (
              <>
                <b>
                  {score + 1}/{mode.challenges.length}
                </b>
                <small>{shots} thrown</small>
              </>
            )}
            {mode.lineup && (
              <>
                <b>{score}</b>
                <small>
                  down · {Math.max(0, mode.lineup.length - shots)} left
                </small>
              </>
            )}
            {mode.cleanup && !mode.waves && (
              <>
                <b>
                  {score}/{total}
                </b>
                <small>cleaned</small>
              </>
            )}
            {mode.waves && (
              <>
                <b
                  className={
                    mode.gold - seconds <= 5 ? 'df-time-low' : undefined
                  }
                >
                  {formatCountdown(mode.gold - seconds)}
                </b>
                <small>time left</small>
              </>
            )}
            {mode.tower && (
              <>
                <b>{score.toFixed(1)}m</b>
                <small>{shots} dropped</small>
              </>
            )}
            {mode.lids && (
              <>
                <b>{score} pts</b>
                <small
                  className={
                    mode.duration - seconds <= 5 ? 'df-time-low' : undefined
                  }
                >
                  {formatCountdown(mode.duration - seconds)} left
                </small>
              </>
            )}
          </div>
          {(mode.lineup || mode.tower) && <AudioToggleButton />}
        </div>
      </div>
      {mode.lids && (
        <div className="df-lid-paddles">
          <button
            type="button"
            className="df-lid-paddle"
            data-open={leftLidOpen}
            onClick={() => {
              if (typeof countdown === 'number') return;
              toggleLid('left');
              playArcadeSound('select');
            }}
          >
            <strong>← LEFT LID</strong>
            <small>{leftLidOpen ? 'OPEN · CATCH' : 'SHUT · SHIELD'}</small>
          </button>
          <button
            type="button"
            className="df-lid-paddle"
            data-open={rightLidOpen}
            onClick={() => {
              if (typeof countdown === 'number') return;
              toggleLid('right');
              playArcadeSound('select');
            }}
          >
            <strong>RIGHT LID →</strong>
            <small>{rightLidOpen ? 'OPEN · CATCH' : 'SHUT · SHIELD'}</small>
          </button>
        </div>
      )}
    </>
  );
});

export default memo(function TrashBlasterOverlay({ overlayMode = 'Classic' }) {
  useArcade();
  const mode = useGame((s) => s.mode);
  const menu = useGame((s) => s.menu);
  const finished = useGame((s) => s.finished);
  const countdown = useGame((s) => s.countdown);
  const toggleMenu = useGame((s) => s.toggleMenu);

  useEffect(() => {
    if (countdown === null || menu || finished) return undefined;
    const delay = countdown === 'GO!' ? 560 : 620;
    const timer = window.setTimeout(() => {
      let next = null;
      if (countdown === 3) next = 2;
      else if (countdown === 2) next = 1;
      else if (countdown === 1) next = 'GO!';
      useGame.setState({ countdown: next });
    }, delay);
    return () => window.clearTimeout(timer);
  }, [countdown, menu, finished]);

  useEffect(() => {
    function handleKey(event) {
      if (event.key === 'Escape' && (mode || menu)) toggleMenu();
    }
    function handleHidden() {
      if (document.hidden && mode && !menu && !useGame.getState().finished)
        toggleMenu();
    }
    window.addEventListener('keydown', handleKey);
    document.addEventListener('visibilitychange', handleHidden);
    return () => {
      window.removeEventListener('keydown', handleKey);
      document.removeEventListener('visibilitychange', handleHidden);
    };
  }, [mode, menu, toggleMenu]);

  if (!mode && !menu) {
    if (overlayMode === 'Games 64') {
      return (
        <OverlayPortal datasetKey="gameOverlayPortal">
          <div className="df-frame">
            <N64UiFilterDefs />
            <div className="df-ui-stage">
              <button
                type="button"
                className="df-start df-btn-start df-freeplay-start"
                onClick={toggleMenu}
              >
                Press Start
              </button>
            </div>
            <div className="df-crt-glass" aria-hidden="true" />
          </div>
        </OverlayPortal>
      );
    }
    return (
      <SceneButtonBar datasetKey="trashBlasterOverlayPortal">
        <AudioToggleButton />
        <ShootTrashButton />
        <ClearTrashButton />
      </SceneButtonBar>
    );
  }

  return (
    <OverlayPortal datasetKey="gameOverlayPortal">
      <div className="df-frame">
        <N64UiFilterDefs />
        <div className="df-ui-stage">
          <GamePanel />
        </div>
        <div className="df-crt-glass" aria-hidden="true" />
      </div>
    </OverlayPortal>
  );
});
