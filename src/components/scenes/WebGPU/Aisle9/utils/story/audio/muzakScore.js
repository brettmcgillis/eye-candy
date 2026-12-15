// "Local Forecast - Elevator" by Kevin MacLeod (incompetech.com), licensed
// under Creative Commons: By Attribution 4.0,
// http://creativecommons.org/licenses/by/4.0/
// Adapted: its first 28 bars, transcribed and replayed on
// small synth voices. Bar 28 of the recording is bar 0 again, so it loops.

export const TEMPO = 82;
export const BAR_STEPS = 16;

// One string per bar, `notes step length` in sixteenths.
const INTRO = {
  bass: [
    'C2 0 2, F1 2 2, F1 5 3, Eb2 8 1, F1 9 1, Bb1 10 3, F1 13 3',
    'Bb1 0 2, Eb2 2 2, Eb2 5 3, D2 8 1, Eb2 9 1, Ab1 10 3, Eb2 13 3',
    'Ab1 0 2, D2 2 2, D2 5 3, C2 8 1, D2 9 1, G1 10 3, G1 13 3',
    'Bb1 0 2, C2 2 2, C2 5 3, Bb1 8 1, C2 9 2, G1 12 4',
  ],
  keys: [
    'C4+Eb4+G4+C5 2 8, D4+Bb4+D5+A5 10 4, D4+F#4+A4+D5 14 4',
    'D4+G4+D5+A5 2 8, C4+Eb4+G4+C5 10 4, Eb4+Ab4+Bb4 14 4',
    'F4+A4+C5 2 8, G4+Bb4+Eb5 10 4, D4+G4+B4+G5 14 4',
    'F4+A4+D5+F5 2 9, G4+Bb4+Eb5+G5 12 4',
  ],
  lead: [
    'G5 2 8, Bb5 10 4, F#5 14 4',
    'F5 2 8, G5 10 4, Eb5+Eb6 14 4',
    'C5+C6 2 4, D5+D6 6 4, Eb5+Eb6 10 4, B5 14 4',
    'D5+D6 2 9, Eb5+Eb6 12 4',
  ],
};

const GROOVE = {
  bass: [
    'G1 0 1, C2 2 2, C2 5 3, G1 8 1, Bb1 9 1, C2 10 2, C2 13 3',
    'G1 0 1, Bb1 1 1, C2 2 2, C2 5 3, G1 8 1, Bb1 9 1, C2 10 2, C2 13 1, Bb1 14 1',
  ],
  keys: [
    'G4 2 2, C4+G4+Bb4+Eb5 4 1, F4+A4+D5+F5 7 1, A4 8 1, G4 10 2, C4+G4+Eb5 12 1, F4+A4+C5+F5 15 1',
    'A4 0 1, G4 2 2, C4+G4+Bb4+Eb5 4 1, F4+A4+D5+F5 7 1, A4 8 2, G4 10 2, G4+Bb4+D5+G5 12 1, F4+A4+D5+F5 15 1',
  ],
};

const RIFF = 'C6 2 1, G5+G6 3 1, C6 4 1, G5+G6 5 1, C#6 6 .3, C6 6.3 4';

const VAMP = { ...GROOVE, lead: ['Eb5+G5 0 2', ''] };

const TUNE = {
  ...GROOVE,
  lead: [RIFF, 'C5+C6 13 1, Bb5 14 2', RIFF, 'C5+C6 13 3'],
};

const SOLO = {
  ...GROOVE,
  lead: [
    'Eb5+Eb6 0 2.5, C5+C6 5 1, C5+C6 7 1, C5+C6 9 1, C5+C6 11 1, C5+C6 13 2',
    'C5+C6 5 1, C5+C6 7 2, C5+C6 9 1, C6 11 1',
    'C5+C6 5 1, C5+C6 7 1, C5+C6+G6 9 1, C5+C6+G6 11 1.5, C5+C6 13 1, C5+C6 15 1',
    'C5+C6 1 1, Eb5+Eb6 2 1, D5+D6 3 1, Eb5+Eb6 4 1.5',
    'D6 1 1, C5+C6+G6 2 1.5, C5+C6+G5 4 1.5',
    'D6 1 1, C5+C6+G5 2 1.5, C5+C6 4 1, Eb5+Eb6 7 1.5',
    'Bb5+F6 1 2, C5+C6+G6 4 2',
    'G5+G6 2 1, F#5+F#6 3 1, F5+F6 5 2, C5+C6 8 1, Eb5+Eb6 9 2, D5+D6 11 1, C5+C6 12 1, Bb5+F6 13 2, C5+C6 15 1',
  ],
};

// The recording's quiet passages are lifted, or the store's hum covers them.
const FORM = [
  { ...INTRO, level: 0.8 },
  { ...VAMP, level: 1.7 },
  { ...VAMP, level: 1.7 },
  { ...TUNE, level: 1.45 },
  { ...TUNE, level: 1.45 },
  { ...INTRO, level: 0.8 },
  { ...SOLO, level: 1.05 },
];

const barsOf = (part) =>
  FORM.flatMap((section) =>
    section.lead.map((_, i) => ({
      level: section.level,
      text: section[part][i % section[part].length],
    }))
  );

export const PARTS = {
  bass: barsOf('bass'),
  keys: barsOf('keys'),
  lead: barsOf('lead'),
};
export const BARS = PARTS.lead.length;

// Two bars of hits, loudness 1 to 9 in sixteenths.
export const DRUMS = {
  hat: '5.8.4.3.5.4.4.4.4.7.4.3.5.4.4.4.',
  kick: '..7..8....7..9....9..8....7..9..',
  rim: '....8.......9.......7.......9...',
  shaker: '.94.75.57...9..8.93.68.69...9..8',
};
