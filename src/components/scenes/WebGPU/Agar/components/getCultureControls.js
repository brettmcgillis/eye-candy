import { folder } from 'leva';

import {
  MESSAGE_SPECIES_OPTIONS,
  PATTERN_LAYOUT_IDS,
} from '@modules/agarPatterns';

import { portraits } from '../utils/portraits';

export default function getCultureControls(values) {
  const range = (label, value, min, max, step) => ({
    label,
    value,
    min,
    max,
    step,
  });
  return {
    Sim: folder(
      {
        seed: range('Seed', values.seed, 1, 99999, 1),
        layout: {
          label: 'Inoculation',
          value: values.layout,
          options: [
            'spores',
            'drift',
            'shallows',
            'garden',
            'blush',
            'network',
            'scraped',
            ...portraits,
            ...PATTERN_LAYOUT_IDS,
          ],
        },
        message: {
          label: 'Message',
          value: values.message,
        },
        messageSpecies: {
          label: 'Message culture',
          value: values.messageSpecies,
          options: MESSAGE_SPECIES_OPTIONS,
        },
        resolution: {
          label: 'Grid',
          value: values.resolution,
          options: [512, 1024, 2048],
        },
        speed: range('Growth speed', values.speed, 0, 16, 0.25),
        branching: { label: 'Branching in gel', value: values.branching },
        inhibition: range('Inhibition', values.inhibition, 0, 2, 0.05),
        brush: range('Tool radius', values.brush, 0.008, 0.08, 0.001),
      },
      { collapsed: true }
    ),
    Look: folder(
      {
        film: {
          label: 'Optics',
          value: values.film,
          options: ['Standard', 'Macro film', 'Submerged'],
        },
        pull: range('Focus pull', values.pull, 0, 1, 0.05),
        macro: { label: 'Macro relief', value: values.macro },
        volume: { label: 'Immersion (reseed)', value: values.volume },
        extinction: range('Gel absorption', values.extinction, 0.05, 1.6, 0.01),
        scatter: range('Subsurface scatter', values.scatter, 0, 2.5, 0.05),
        ior: range('Refractive index', values.ior, 1, 1.55, 0.005),
        gel: { label: 'Gel tint', value: values.gel },
        tableColor: { label: 'Table', value: values.tableColor },
        fuzz: range('Velvet depth', values.fuzz, 0, 2, 0.05),
        dew: range('Guttation', values.dew, 0, 2, 0.05),
      },
      { collapsed: true }
    ),
  };
}
