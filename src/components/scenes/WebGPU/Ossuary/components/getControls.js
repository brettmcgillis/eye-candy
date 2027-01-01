import { folder } from 'leva';

import { SCULPT_SEEDS } from '../utils/defaultSculpts';

const SCULPT_OPTIONS = Object.keys(SCULPT_SEEDS);

export function getSculptControls() {
  return folder(
    {
      sculptPreset: {
        label: 'Starter Sculpt',
        options: SCULPT_OPTIONS,
        value: 'Bone Reliquary',
      },
      seed: {
        label: 'Seed',
        value: 1337,
        min: 1,
        max: 9999,
        step: 1,
      },
      density: {
        label: 'Bone Density',
        value: 1.15,
        min: 0.6,
        max: 1.75,
        step: 0.05,
      },
      mutation: {
        label: 'Mutation',
        value: 0.55,
        min: 0,
        max: 1.4,
        step: 0.05,
      },
      slideSpeed: {
        label: 'Play Slide Speed',
        value: 0.45,
        min: 0.05,
        max: 1.5,
        step: 0.05,
      },
    },
    { collapsed: true }
  );
}

export function getBoneMaterialControls() {
  return folder(
    {
      ivoryColor: { label: 'Ivory', value: '#f1eadb' },
      agedColor: { label: 'Aged Marrow', value: '#cbb793' },
      creviceColor: { label: 'Crevice Stain', value: '#271e16' },
      boneAge: {
        label: 'Aging',
        value: 0.36,
        min: 0,
        max: 1,
        step: 0.02,
      },
      boneGrease: {
        label: 'Grease Sheen',
        value: 0.24,
        min: 0,
        max: 1,
        step: 0.02,
      },
      bonePorosity: {
        label: 'Porosity',
        value: 0.62,
        min: 0,
        max: 1,
        step: 0.02,
      },
    },
    { collapsed: true }
  );
}

export function getTrayControls() {
  return folder(
    {
      steelTint: { label: 'Steel Tint', value: '#cfd5dc' },
      scratchIntensity: {
        label: 'Scratches',
        value: 0.95,
        min: 0,
        max: 1.5,
        step: 0.02,
      },
      wearIntensity: {
        label: 'Wear & Patina',
        value: 0.68,
        min: 0,
        max: 1.4,
        step: 0.02,
      },
      brushStrength: {
        label: 'Brushed Grain',
        value: 0.85,
        min: 0,
        max: 1.4,
        step: 0.02,
      },
      smudgeIntensity: {
        label: 'Smudges & Oil',
        value: 0.55,
        min: 0,
        max: 1.4,
        step: 0.02,
      },
      tableColor: { label: 'Exam Table', value: '#13161b' },
      envIntensity: {
        label: 'Studio Softboxes',
        value: 1.0,
        min: 0.2,
        max: 2.2,
        step: 0.05,
      },
    },
    { collapsed: true }
  );
}
