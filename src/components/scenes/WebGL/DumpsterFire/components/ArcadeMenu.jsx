import React, { memo, useEffect, useRef, useState } from 'react';
import { LuX } from 'react-icons/lu';

import { AudioToggleButton } from '@app/scaffold/overlay/components/AudioToggle';
import OverlayIconButton from '@app/scaffold/overlay/components/OverlayIconButton';

import { bestTier, medalTier, recordFor } from '../hooks/useArcade';
import useGame, { MODES } from '../hooks/useGame';
import useGamepadMenu from '../hooks/useGamepadMenu';
import { difficulty } from '../utils/difficulties';
import { Portrait } from './Roster';

const Logo = memo(function Logo() {
  return (
    <div className="df-logo" aria-label="DumpsterFire64">
      <span>Dumpster</span>
      <span>Fire</span>
      <sup>64</sup>
    </div>
  );
});

export default memo(function ArcadeMenu() {
  const { title, mode, finished, toggleMenu, start, openMenu } = useGame();
  const [select, setSelect] = useState(null);
  const grid = useRef(null);
  const paused = mode && !finished;

  const moveFocus = (direction) => {
    if (!grid.current) return;
    const columns = getComputedStyle(grid.current).gridTemplateColumns.split(
      ' '
    ).length;
    const offset = {
      right: 1,
      left: -1,
      up: -columns,
      down: columns,
    }[direction];
    if (!offset) return;
    const choices = Array.from(grid.current.children);
    if (!choices.length) return;
    const index = choices.indexOf(document.activeElement);
    choices[
      index < 0 ? 0 : (index + offset + choices.length) % choices.length
    ].focus();
  };

  useGamepadMenu({
    active: true,
    onMove: moveFocus,
    onConfirm: () => {
      if (title) {
        openMenu();
        return;
      }
      const focused = document.activeElement;
      if (focused?.tagName === 'BUTTON' && focused.closest?.('.df-frame')) {
        focused.click();
      } else {
        grid.current?.children?.[0]?.focus();
      }
    },
    onBack: () => {
      if (select) setSelect(null);
      else if (!title) toggleMenu();
    },
    onStart: () => {
      if (title) openMenu();
      else toggleMenu();
    },
  });

  useEffect(() => {
    function navigate(event) {
      if (event.target.closest?.('input,textarea,[contenteditable]')) return;
      if (title && event.key === 'Enter' && !event.target.closest?.('button'))
        openMenu();
      const dir = {
        ArrowRight: 'right',
        ArrowLeft: 'left',
        ArrowUp: 'up',
        ArrowDown: 'down',
      }[event.key];
      if (!dir || !grid.current) return;
      event.preventDefault();
      moveFocus(dir);
    }
    window.addEventListener('keydown', navigate);
    return () => window.removeEventListener('keydown', navigate);
  }, [title, openMenu]);

  if (select)
    return (
      <section className="df-menu df-levels" aria-label="Difficulty">
        <header>{select.name}</header>
        <div ref={grid} className="df-grid">
          {select.levels.map((choice) => {
            const game = difficulty(select, choice);
            const best = recordFor(game);
            const tier = medalTier(game, best);
            return (
              <button
                className="df-option"
                type="button"
                key={choice.level}
                onClick={() => start(game)}
              >
                {tier && (
                  <span
                    className="df-medal"
                    data-tier={tier}
                    aria-label={`${tier} medal`}
                  >
                    ★
                  </span>
                )}
                <strong>{choice.level}</strong>
                <span>{choice.detail}</span>
                {best > 0 && (
                  <small>
                    Best {best} {game.unit}
                  </small>
                )}
              </button>
            );
          })}
        </div>
        <footer>
          <button
            type="button"
            className="df-btn-b"
            onClick={() => setSelect(null)}
          >
            Back
          </button>
        </footer>
      </section>
    );
  if (title)
    return (
      <div className="df-title">
        <Logo />
        <div className="df-title-foot">
          <footer>
            <button
              type="button"
              className="df-start df-btn-start"
              onClick={openMenu}
            >
              Press Start
            </button>
            <AudioToggleButton />
          </footer>
          <small className="df-credit">© 1998 EYE-CANDY · 64-BIT</small>
        </div>
      </div>
    );
  return (
    <section className="df-menu" aria-label="Game modes">
      <header>
        <AudioToggleButton />
        {paused ? 'Paused' : <Logo />}
        <OverlayIconButton icon={LuX} label="Close menu" onClick={toggleMenu} />
      </header>
      <div className="df-grid" ref={grid}>
        {MODES.map((game) => {
          const best = recordFor(game);
          const tier = game.levels
            ? bestTier(
                game.levels.map((choice) => {
                  const leveled = difficulty(game, choice);
                  return medalTier(leveled, recordFor(leveled));
                })
              )
            : medalTier(game, best);
          return (
            <button
              type="button"
              className="df-option"
              key={game.id}
              data-game={game.id}
              onClick={() => (game.levels ? setSelect(game) : start(game))}
            >
              <span className="df-badge">
                {game.id === mode?.id ? 'Restart' : game.mood}
              </span>
              {tier && (
                <span
                  className="df-medal"
                  data-tier={tier}
                  aria-label={`${tier} medal`}
                >
                  ★
                </span>
              )}
              <Portrait item={game.portrait} spin />
              <strong>{game.name}</strong>
              <small>{game.hint}</small>
            </button>
          );
        })}
      </div>
      <footer>
        {paused && (
          <button type="button" className="df-btn-a" onClick={toggleMenu}>
            Resume
          </button>
        )}
        <button type="button" className="df-btn-b" onClick={() => start()}>
          Free play
        </button>
      </footer>
    </section>
  );
});
