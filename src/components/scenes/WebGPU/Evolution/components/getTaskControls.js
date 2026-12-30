import { button, folder } from 'leva';

import { choice, presetReader, range } from './controlHelpers';

export const MODES = ['solo', 'herd', 'scatter', 'soccer', 'evolve'];

export default function getTaskControls(preset, { onRestart }) {
  const p = presetReader(preset);
  return folder(
    {
      mode: choice('Mode', p('mode'), MODES),
      crowd: range('Crowd', p('crowd'), 1, 8, 1),
      teamSize: range('Team Size', p('teamSize'), 1, 3, 1),
      matchSeed: { label: 'Seed', value: p('matchSeed') },
      speed: range('Speed', p('speed'), 0.25, 4, 0.25),
      paused: { label: 'Paused', value: p('paused') },
      follow: { label: 'Follow', value: p('follow') },
      restart: button(() => onRestart()),
    },
    { collapsed: true }
  );
}
