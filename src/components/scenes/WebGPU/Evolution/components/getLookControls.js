import { folder } from 'leva';

import { presetReader, range } from './controlHelpers';

const COLOR_KEYS = [
  ['backgroundColor', 'Background'],
  ['floorColor', 'Floor'],
  ['gridColor', 'Grid'],
  ['passiveColor', 'Passive Edge'],
  ['relaxedColor', 'Relaxed Muscle'],
  ['activeColor', 'Active Muscle'],
  ['faceColor', 'Skin'],
  ['rivalRelaxedColor', 'Rival Relaxed'],
  ['rivalActiveColor', 'Rival Active'],
  ['rivalFaceColor', 'Rival Skin'],
  ['goalColor', 'Goal'],
  ['pitchColor', 'Pitch'],
  ['pitchStripeColor', 'Pitch Stripe'],
];

export default function getLookControls(preset) {
  const p = presetReader(preset);
  return folder(
    {
      faceOpacity: range('Skin Opacity', p('faceOpacity'), 0, 1, 0.01),
      lineWidth: range('Edge Width', p('lineWidth'), 0.005, 0.08, 0.001),
      dotSize: range('Node Size', p('dotSize'), 0, 0.1, 0.002),
      clayBeings: { label: 'Clay Beings', value: p('clayBeings') },
      showDots: { label: 'Nodes', value: p('showDots') },
      showFaces: { label: 'Skin', value: p('showFaces') },
      Colors: folder(
        Object.fromEntries(
          COLOR_KEYS.map(([key, label]) => [key, { label, value: p(key) }])
        ),
        { collapsed: true }
      ),
    },
    { collapsed: true }
  );
}
