import { useEffect, useMemo, useRef } from 'react';

import { useThree } from '@react-three/fiber';

import { DUMPSTER_LID_MAX_ANGLE } from '../components/ArticulatedDumpster';
import { SHOT_TUNING_PRESETS } from '../utils/sceneData';
import { closedAngle } from '../utils/trickShots';
import useGame from './useGame';

function gameCamera(aspect, { cleanup, challenges, tower, lids }, challenge) {
  const offset = (challenge?.sweep ? 1.8 : 0) - (challenge?.fire ? 1.4 : 0);
  const portrait = aspect < 1;
  let frame;
  if (tower) {
    frame = portrait
      ? { position: [-9, 4.9, 12.2], target: [-9, 2.3, 0.2], fov: 72 }
      : {
          position: [-9, 5.6, 15.2],
          target: [-9, 2.4, 0.2],
          fov: (2 * Math.atan(Math.max(0.42, 0.56 / aspect)) * 180) / Math.PI,
        };
  } else if (lids) {
    frame = portrait
      ? { position: [-9, 4.7, 11.4], target: [-9, 2.4, 0.2], fov: 68 }
      : {
          position: [-9, 5.6, 15.2],
          target: [-9, 3.0, 0.2],
          fov: (2 * Math.atan(Math.max(0.42, 0.56 / aspect)) * 180) / Math.PI,
        };
  } else if (challenges) {
    frame = portrait
      ? {
          position: [-9 + offset, 5.5, 12.6],
          target: [-9 + offset, 1.5, 3.2],
          fov: 70,
        }
      : {
          position: [-9 + offset, 6.3, 15],
          target: [-9 + offset, 1.6, 3.8],
          fov: (2 * Math.atan(Math.max(0.4, 0.52 / aspect)) * 180) / Math.PI,
        };
  } else {
    frame = portrait
      ? {
          position: cleanup ? [-9, 4.4, 11.4] : [-9, 4.9, 10.6],
          target: cleanup ? [-9, 0.6, 1.6] : [-9, 1.0, -1.6],
          fov: cleanup ? 70 : 74,
        }
      : {
          position: cleanup ? [-9, 4.7, 14] : [-9, 6, 12],
          target: cleanup ? [-9, 0.5, 2] : [-9, 0.8, -3],
          fov:
            (2 *
              Math.atan(
                Math.max(cleanup ? 0.34 : 0.48, (cleanup ? 0.6 : 0.82) / aspect)
              ) *
              180) /
            Math.PI,
        };
  }
  return {
    mode: 'fixed',
    autoFit: false,
    fixed: { shots: { game: { desktop: frame, mobile: frame } } },
  };
}

export default function useGameSetup(config) {
  const challenge = useGame(
    (s) => s.mode?.challenges?.[Math.min(s.score, s.mode.challenges.length - 1)]
  );
  const lit = useGame((s) => s.lit);
  const leftLidOpen = useGame((s) => s.leftLidOpen);
  const rightLidOpen = useGame((s) => s.rightLidOpen);
  const aspect = useThree((s) => s.size.width / s.size.height);
  const mode = useGame((s) => s.mode);
  const menu = useGame((s) => s.menu);
  const intro = useGame((s) => s.intro);
  const round = useGame((s) => s.round);
  const prevOverlayModeRef = useRef(null);
  const camera = useMemo(
    () => mode && gameCamera(aspect, mode, challenge),
    [mode, aspect, challenge]
  );

  useEffect(() => {
    const hasQueryGame =
      new URLSearchParams(window.location.search).get('game') === '64';
    if (hasQueryGame) useGame.getState().showTitle();
    return () => useGame.getState().start();
  }, []);

  // Boot straight into the N64 Start Menu whenever the DumpsterFire64 preset
  // is loaded or selected, and exit cleanly when switching to a classic preset.
  useEffect(() => {
    const prev = prevOverlayModeRef.current;
    prevOverlayModeRef.current = config.overlayMode;
    if (config.overlayMode === 'Games 64' && prev !== 'Games 64') {
      const state = useGame.getState();
      if (!state.mode && !state.menu) state.showTitle();
    } else if (
      prev === 'Games 64' &&
      config.overlayMode !== 'Games 64' &&
      new URLSearchParams(window.location.search).get('game') !== '64'
    ) {
      useGame.getState().start();
    }
  }, [config.overlayMode]);

  useEffect(() => {
    if (!config.showOverlay && (mode || useGame.getState().menu))
      useGame.getState().start();
  }, [config.showOverlay, mode]);

  const inArcadeMenu = !mode && (menu || intro);
  if (!mode) {
    if (!inArcadeMenu) return config;
    return {
      ...config,
      brickWallConfig: {
        ...config.brickWallConfig,
        brickWallEnabled: true,
        stationary: true,
        brickWallLength: 24,
        brickWallHeight: 4.5,
        brickWallHoles: 0,
        brickWallCrumble: 0,
        brickWallRubble: 0,
        position: [-6.75, 0, 3],
      },
    };
  }
  return {
    ...config,
    round: challenge ? `${round}-${challenge.name}` : round,
    ...((challenge || mode.tower) && { showEffects: lit, igniteOnHit: false }),
    ...(challenge?.sweep && {
      sidewalkGroundConfig: {
        ...config.sidewalkGroundConfig,
        rows: 1,
        enabled: true,
      },
    }),
    mode,
    camera,
    generation: {
      ...config.generation,
      trashLayout: 'none',
      ...(challenge && { carpetEnabled: false }),
      dumpsterContents: 'empty',
    },
    brickWallConfig: {
      ...config.brickWallConfig,
      brickWallEnabled: !challenge,
      stationary: true,
      brickWallLength: 24,
      brickWallHeight: 4.5,
      brickWallHoles: 0,
      brickWallCrumble: 0,
      brickWallRubble: 0,
      position: [-6.75, 0, 3],
    },
    dumpsterConfig: (() => {
      if (mode.lids) {
        return {
          leftLidRotation: leftLidOpen ? -2.7 : DUMPSTER_LID_MAX_ANGLE,
          rightLidRotation: rightLidOpen ? -2.7 : DUMPSTER_LID_MAX_ANGLE,
        };
      }
      if (challenge?.lid) {
        return { leftLidRotation: closedAngle, rightLidRotation: closedAngle };
      }
      return {
        leftLidRotation: challenge ? 0 : -2.7,
        rightLidRotation: challenge ? 0 : -2.7,
      };
    })(),
    trashShotConfig: {
      ...config.trashShotConfig,
      ...SHOT_TUNING_PRESETS.Fun,
      boost: mode.boost,
      windUpEnabled: false,
    },
  };
}
