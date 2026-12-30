import { folder } from 'leva';

import { PLAN_NAMES } from '@modules/evolution';

import { choice, presetReader, range } from './controlHelpers';

export default function getBodyControls(preset) {
  const p = presetReader(preset);
  return folder(
    {
      plan: choice('Plan', p('plan'), PLAN_NAMES),
      bodySize: range('Size', p('bodySize'), 0.6, 1.6, 0.05),
      bodyWidth: range('Width', p('bodyWidth'), 0.8, 3, 0.05),
      bodyHeight: range('Height', p('bodyHeight'), 0.8, 3, 0.05),
      bodyLength: range('Length', p('bodyLength'), 0.8, 4, 0.05),
      legLength: range('Leg Length', p('legLength'), 0.2, 0.7, 0.01),
      legThickness: range('Leg Thickness', p('legThickness'), 0.15, 0.5, 0.01),
      legSplay: range('Leg Splay', p('legSplay'), 0, 1, 0.05),
      segments: range('Segments', p('segments'), 2, 8, 1),
      cell: range('Lattice', p('cell'), 0.3, 0.6, 0.01),
      muscleDensity: range('Muscle Density', p('muscleDensity'), 0.05, 1, 0.05),
      softness: range('Stiffness', p('softness'), 0.3, 3, 0.05),
      bodySeed: { label: 'Body Seed', value: p('bodySeed') },
    },
    { collapsed: true }
  );
}
