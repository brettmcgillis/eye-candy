import { button, folder } from 'leva';

import { localEnv } from '@utils/appUtils';

import { choice, presetReader, range } from './controlHelpers';

export default function getBrainControls(preset, { onCopyBrain }) {
  const p = presetReader(preset);
  return folder(
    {
      brainKind: choice('Brain', p('brainKind'), ['muscle', 'mlp']),
      brainSource: choice('Source', p('brainSource'), ['trained', 'random']),
      Evolve: folder(
        {
          evolveFrom: choice('Start From', p('evolveFrom'), [
            'scratch',
            'trained',
          ]),
          evolvePairs: range('Pairs', p('evolvePairs'), 4, 48, 1),
          evolveSigma: range('Sigma', p('evolveSigma'), 0.005, 0.2, 0.005),
          evolveRate: range(
            'Learning Rate',
            p('evolveRate'),
            0.002,
            0.1,
            0.002
          ),
          evolveSteps: range('Episode Steps', p('evolveSteps'), 60, 600, 30),
          evolveWorkers: range('Workers', p('evolveWorkers'), 1, 12, 1),
          ...(localEnv() ? { copyBrain: button(() => onCopyBrain()) } : {}),
        },
        { collapsed: true }
      ),
      Physics: folder(
        {
          muscleStrength: range(
            'Muscle Strength',
            p('muscleStrength'),
            50,
            3000,
            10
          ),
          friction: range('Friction', p('friction'), 0, 1200, 10),
          gravity: range('Gravity', p('gravity'), 1, 20, 0.1),
        },
        { collapsed: true }
      ),
    },
    { collapsed: true }
  );
}
