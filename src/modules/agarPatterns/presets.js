// Ready-to-integrate preset definitions for Agar's logo layouts.
// Each entry is a clean override object meant to be merged with Agar's own
// SAVED_BASE inside src/components/scenes/WebGPU/Agar/presets/presets.js
// (preserving docs/scene-presets.md's rule that scene presets stay atomic
// inside the scene's presets.js without cross-importing live defaults).

const OVERHEAD_SHOT = {
  macro: true,
  volume: true,
  extinction: 0.58,
  tableColor: '#141118',
  lightAmbientIntensity: 0.42,
  lightKeyElevation: 38,
  lightKeyIntensity: 2.65,
  lightRimIntensity: 2.35,
  orbitDesktopFov: 24,
  orbitDesktopPosition: { x: 0, y: 12.8, z: 2.4 },
  orbitMobileFov: 34,
  orbitMobilePosition: { x: 0, y: 15.2, z: 2.8 },
  postEnabled: false,
};

const MACRO_TILT_SHOT = {
  ...OVERHEAD_SHOT,
  orbitDesktopFov: 23,
  orbitDesktopPosition: { x: 0, y: 9.8, z: 6.2 },
  orbitMobileFov: 33,
  orbitMobilePosition: { x: 0, y: 12.4, z: 8.2 },
  postEnabled: true,
  postDofFocalLength: 2.5,
  postDofBokehScale: 3.4,
};

export const AGAR_LOGO_PRESET_SPECS = {
  // 1. Grown inner shapes
  'Bret Culture': {
    ...MACRO_TILT_SHOT,
    layout: 'bret-inner',
    seed: 184,
    gel: '#9c4514',
    speed: 0.25,
    fuzz: 1.35,
    dew: 1.35,
  },
  'Reversal Culture': {
    ...MACRO_TILT_SHOT,
    layout: 'reversal-inner',
    seed: 217,
    gel: '#8a3918',
    speed: 0.25,
    fuzz: 1.35,
    dew: 1.35,
  },
  'Argyle Culture': {
    ...MACRO_TILT_SHOT,
    layout: 'argyle-inner',
    seed: 311,
    gel: '#944018',
    speed: 0.25,
    fuzz: 1.35,
    dew: 1.35,
  },

  // 2. Multi-culture grown inner + outer shapes (Aspergillus + Crimson Yeast)
  'Bret Dual Culture': {
    ...OVERHEAD_SHOT,
    layout: 'bret-dual',
    seed: 312,
    gel: '#a14814',
    speed: 0.25,
    fuzz: 1.4,
    dew: 1.4,
    inhibition: 1.25,
  },
  'Reversal Dual Culture': {
    ...OVERHEAD_SHOT,
    layout: 'reversal-dual',
    seed: 404,
    gel: '#8d3a15',
    speed: 0.25,
    fuzz: 1.4,
    dew: 1.4,
    inhibition: 1.25,
  },
  'Argyle Dual Culture': {
    ...OVERHEAD_SHOT,
    layout: 'argyle-dual',
    seed: 419,
    gel: '#9a4316',
    speed: 0.25,
    fuzz: 1.4,
    dew: 1.4,
    inhibition: 1.25,
  },

  // 3. Multi-culture TurboFlex approximation (all 5 Agar species)
  'TurboFlex Culture': {
    ...OVERHEAD_SHOT,
    layout: 'turboflex',
    seed: 512,
    gel: '#201829',
    extinction: 0.72,
    tableColor: '#0e0c14',
    speed: 0.25,
    fuzz: 1.15,
    dew: 0.9,
    inhibition: 1.3,
  },

  // 4. Timelapse growth into the 3 shapes
  'Bret Timelapse': {
    ...OVERHEAD_SHOT,
    layout: 'bret-grow',
    seed: 184,
    gel: '#9b4415',
    speed: 6,
    fuzz: 1.3,
    dew: 1.2,
    inhibition: 1.15,
  },
  'Reversal Timelapse': {
    ...OVERHEAD_SHOT,
    layout: 'reversal-grow',
    seed: 217,
    gel: '#8e3b17',
    speed: 6,
    fuzz: 1.3,
    dew: 1.2,
    inhibition: 1.15,
  },
  'TurboFlex Timelapse': {
    ...OVERHEAD_SHOT,
    layout: 'turboflex-grow',
    seed: 512,
    gel: '#201829',
    extinction: 0.72,
    tableColor: '#0e0c14',
    speed: 6,
    fuzz: 1.15,
    dew: 0.85,
    inhibition: 1.2,
  },
  'Argyle Timelapse': {
    ...OVERHEAD_SHOT,
    layout: 'argyle-grow',
    seed: 419,
    gel: '#9a4316',
    speed: 6,
    fuzz: 1.35,
    dew: 1.2,
    inhibition: 1.2,
  },

  // 5. Pre-scraped in the shape of Bret, Reversal & Argyle
  'Bret Scraped': {
    ...MACRO_TILT_SHOT,
    layout: 'bret-scraped',
    seed: 91,
    gel: '#a54a16',
    speed: 0.25,
    fuzz: 1.3,
    dew: 1.3,
  },
  'Reversal Scraped': {
    ...MACRO_TILT_SHOT,
    layout: 'reversal-scraped',
    seed: 97,
    gel: '#a54a16',
    speed: 0.25,
    fuzz: 1.3,
    dew: 1.3,
  },
  'Argyle Scraped': {
    ...MACRO_TILT_SHOT,
    layout: 'argyle-scraped',
    seed: 107,
    gel: '#a54a16',
    speed: 0.25,
    fuzz: 1.3,
    dew: 1.3,
  },

  // 6. Live hand-drawn scrape animation (Bret & Reversal)
  'Bret Hand Scrape': {
    ...OVERHEAD_SHOT,
    layout: 'bret-scrape-live',
    seed: 91,
    gel: '#a54a16',
    speed: 0.5,
    fuzz: 1.3,
    dew: 1.25,
  },
  'Reversal Hand Scrape': {
    ...OVERHEAD_SHOT,
    layout: 'reversal-scrape-live',
    seed: 97,
    gel: '#a54a16',
    speed: 0.5,
    fuzz: 1.3,
    dew: 1.25,
  },

  // 7. Custom message typography (grown, timelapse, scraped)
  'Living Type': {
    ...MACRO_TILT_SHOT,
    layout: 'message-grown',
    message: 'ALIVE',
    messageSpecies: 'Velvet Penicillium',
    seed: 241,
    gel: '#984316',
    speed: 0.25,
    fuzz: 1.38,
    dew: 1.35,
  },
  'Message Timelapse': {
    ...OVERHEAD_SHOT,
    layout: 'message-grow',
    message: 'ALIVE',
    messageSpecies: 'Mixed',
    seed: 241,
    gel: '#964116',
    speed: 6,
    fuzz: 1.35,
    dew: 1.2,
    inhibition: 1.15,
  },
  'Scraped Message': {
    ...OVERHEAD_SHOT,
    layout: 'message-scraped',
    message: 'GROWING\nON YOU',
    messageSpecies: 'Velvet Penicillium',
    seed: 131,
    gel: '#b25218',
    speed: 0.25,
    fuzz: 1.05,
    dew: 1.2,
  },
};

export function createAgarLogoPresets(savedBase) {
  return Object.fromEntries(
    Object.entries(AGAR_LOGO_PRESET_SPECS).map(([name, spec]) => [
      name,
      { ...savedBase, ...spec },
    ])
  );
}
