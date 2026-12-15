import SIGHTINGS from './sightings';

// The guided story, in order. `text` is what the dialog box types.
//
//   look      the preset the moment is staged with
//   at, on    security camera clock and date at the start of the step
//   shot      from/to or path, in store metres (see utils/story/shots.js)
//   mods      controls changed on top of that preset
//   beats     several looks or cameras inside one step, `each` seconds apart
//   hole      black hole size at the start and end of the step
//   spliced   beats are separate recordings, cut hard one into the next
//   shelves   seconds over which the debris is pulled off the shelves; without
//             it the debris is already in orbit
//   closing   ramps the aberration up with how near the hole is
//   film      seconds on screen in the video; steps without it are site only
//   only      'film' for lines that belong to the post, not the site
//   find      something to inspect on a walk: the marker, and how near the
//             visitor must stand to `spot`
//   explore   hands control to the visitor; never filmed
//   rats      the cam opens on its own pack of rats, set off afresh; every
//             other moment shares the pack that lives in its place

const CAMS = {
  cam1: {
    label: 'CAM 01',
    shot: {
      fov: [80, 64],
      from: [
        [3.35, 3.03, -4.31],
        [-0.95, 0.95, -0.35],
      ],
      sway: 0.12,
    },
  },
  cam2: {
    label: 'CAM 02',
    shot: {
      fov: [80, 58],
      from: [
        [5.07, 3.19, 1.59],
        [-0.6, 1.1, -0.2],
      ],
      sway: 0.12,
    },
  },
  cam3: {
    label: 'CAM 03',
    shot: {
      fov: [80, 64],
      from: [
        [-5.88, 3.16, 1.93],
        [-1.2, 1, -0.1],
      ],
      sway: 0.12,
    },
  },
};

const LOT_CAM = {
  label: 'PARKING LOT',
  look: 'Parking Lot Cam',
  rats: true,
};
const ALLEY_CAM = {
  label: 'ALLEY',
  look: 'Back Alley',
  rats: true,
};
const STOCK_CAM = {
  label: 'STOCK ROOM',
  look: 'Stock Room',
  rats: true,
};

const camBeats = (size) =>
  Object.entries(CAMS).map(([id, cam]) => ({
    ...cam,
    look: `${id.replace('cam', 'Cam ')} - ${size}`,
  }));

export const HOLE_CENTER = [-1, 1.5, 0];

export const STEPS = [
  {
    film: 2.6,
    id: 'title',
    kind: 'title',
    look: 'Exterior - Night',
    shot: {
      fov: [46, 66],
      from: [
        [3.4, 0.9, 9.2],
        [-5.4, 2.4, -8],
      ],
      to: [
        [2.6, 0.95, 8],
        [-5.4, 2.4, -8],
      ],
    },
  },
  {
    film: 4,
    id: 'greeting',
    look: 'Exterior - Night',
    only: 'film',
    shot: {
      fov: [46, 66],
      from: [
        [2.6, 0.95, 8],
        [-5.4, 2.4, -8],
      ],
      to: [
        [1.2, 1, 6],
        [-5.4, 2.4, -8],
      ],
    },
    text: "Hey guys, sorry I haven't been posting much lately. Been pretty busy.",
  },
  {
    film: 5,
    id: 'secondJob',
    look: 'Exterior - Night',
    shot: {
      fov: [46, 66],
      from: [
        [1.2, 1, 6],
        [-5.4, 2.4, -8],
      ],
      to: [
        [-1.6, 1.1, 2.4],
        [-5.6, 2.6, -8],
      ],
    },
    text: 'I had to pick up a second job down at the Aisle 9, working overnights to make ends meet.',
  },
  {
    cut: true,
    film: 3.8,
    id: 'quiet',
    look: 'Exterior - Night',
    shot: {
      fov: [50, 70],
      from: [
        [-5.8, 1.2, 1.2],
        [-5.8, 2.5, -8.2],
      ],
      to: [
        [-5.8, 1.45, -4.6],
        [-5.8, 2.1, -8.2],
      ],
    },
    text: "It's not great, but at least it's quiet.",
  },
  {
    aside: 'Or have a look around.',
    explore: 'walk',
    find: { marker: [3.5, 1.95, -26.8], radius: 2, spot: [3.5, -27.9] },
    finish: { radius: 1.5, spot: [-5.8, -7.9] },
    goal: 'Head inside',
    id: 'lot',
    look: 'Exterior - Night',
    start: { look: [-5.8, -8], spot: [-4.6, 3] },
  },
  {
    chime: true,
    film: 3.6,
    id: 'smooth',
    look: 'Guided Tour - Night - No BH',
    shot: {
      fov: [60, 78],
      path: [
        [4.9, 1.6, -0.2],
        [4.2, 1.6, -1.3],
        [2.6, 1.6, -1.65],
        [0.6, 1.6, -1.6],
      ],
      target: [-3.5, 1.1, -1.5],
    },
    text: 'It was going pretty smoothly until a few weeks ago.',
  },
  {
    cut: true,
    film: 4.2,
    id: 'rounds',
    look: 'Guided Tour - Night - No BH',
    shot: {
      fov: [60, 78],
      path: [
        [-5.3, 1.6, -0.48],
        [-4.2, 1.6, -0.48],
        [-3, 1.6, -0.48],
        [-1.8, 1.6, -0.48],
      ],
      target: [3, 1.15, -0.48],
    },
    text: 'I got there a bit after midnight, made my usual rounds...',
  },
  {
    checkpoints: [
      { label: 'Coolers', spot: [1.2, 1.5] },
      { label: 'Snacks', spot: [-3.3, -0.48] },
      { label: 'Register', spot: [2.9, -3.45] },
    ],
    explore: 'walk',
    goal: 'Make your rounds',
    id: 'walkRounds',
    look: 'Guided Tour - Night - No BH',
    start: { look: [-4, -1.6], spot: [4.2, -1.6] },
  },
  {
    beats: [
      {
        look: 'Guided Tour - Night - No BH',
        shot: {
          fov: [58, 76],
          from: [
            [5.1, 1.6, 0.1],
            [2.2, 1.15, 3],
          ],
          to: [
            [3.9, 1.6, 0.5],
            [1, 1.15, 3],
          ],
        },
      },
      {
        look: 'Guided Tour - Night - No BH',
        shot: {
          fov: [48, 62],
          from: [
            [3.9, 1.6, -0.7],
            [3.9, 1.35, -5],
          ],
          to: [
            [3.9, 1.6, -1.8],
            [3.9, 1.35, -5],
          ],
        },
      },
      {
        look: 'Guided Tour - Night - No BH',
        shot: {
          fov: [52, 70],
          from: [
            [-1.1, 1.6, -3.4],
            [-1, 1.15, 3],
          ],
          to: [
            [-1.1, 1.6, -2.6],
            [-1, 1.15, 3],
          ],
        },
      },
    ],
    each: 1.4,
    film: 4.4,
    id: 'coolers',
    text: 'Coolers humming. Coffee burnt. Nobody in the aisles.',
  },
  {
    ...CAMS.cam3,
    at: '03:11:40',
    film: 5,
    hole: { delay: 0.5, from: 0, to: 1 },
    id: 'noticed',
    look: 'Cam 3 - BH',
    shelves: { from: 1.2, over: 1.9 },
    text: "...and that's when I noticed it on the security cameras.",
  },
  {
    at: '03:11:52',
    beats: [LOT_CAM, ALLEY_CAM, STOCK_CAM, ...camBeats('BH')],
    explore: 'cams',
    goal: 'Check the cameras',
    id: 'checkCams',
  },
  {
    at: '03:11:52',
    beats: [LOT_CAM, ALLEY_CAM, STOCK_CAM],
    each: 1.3,
    film: 3.9,
    id: 'quietCams',
    only: 'film',
  },
  {
    ...CAMS.cam1,
    at: '03:12:08',
    film: 3.4,
    id: 'threeToFour',
    look: 'Cam 1 - BH',
    text: 'It always shows up between 2:45 and 4:00 am.',
  },
  {
    ...CAMS.cam2,
    at: '03:26:31',
    film: 3.4,
    id: 'schedule',
    look: 'Cam 2 - BH',
    text: "It's never on the delivery schedule.",
  },
  {
    beats: SIGHTINGS,
    each: 0.8,
    film: 5.6,
    id: 'different',
    spliced: true,
    text: 'It looks different every time.',
  },
  {
    closing: true,
    cut: true,
    film: 3.8,
    id: 'closer',
    look: 'Store - BH - CA',
    shot: {
      ease: 'in',
      fov: [55, 68],
      from: [
        [-1.1, 1.62, -3.3],
        [-1, 1.5, 0],
      ],
      shake: 0.02,
      to: [
        [-1.02, 1.55, -1.25],
        [-1, 1.4, 0],
      ],
    },
    text: 'I took a closer look once...',
  },
  {
    closing: true,
    explore: 'walk',
    goal: 'Take a closer look',
    id: 'approach',
    look: 'Store - BH - CA',
    pull: true,
    start: { look: [-1, 0], spot: [-1.1, -3.4] },
  },
  {
    cut: true,
    film: 4.4,
    id: 'pulled',
    look: 'Store - BH - CA',
    shot: {
      ease: 'out',
      fov: [58, 72],
      from: [
        [-1.02, 1.5, -1.15],
        [-1, 1.4, 0],
      ],
      shake: 0.03,
      to: [
        [-1.15, 1.6, -3.5],
        [-1, 1.25, 0],
      ],
    },
    text: '...but it almost pulled me in. Now I keep a safe distance.',
  },
  {
    at: '03:34:07',
    beats: camBeats('Med BH'),
    each: 1.6,
    film: 4.8,
    id: 'racks',
    shelves: { from: 0.3, over: 3 },
    text: 'Some nights it takes a bag of chips. Some nights it takes the whole rack.',
  },
  {
    cut: true,
    film: 3.6,
    id: 'shrinkage',
    look: 'Store - Med BH - CA',
    mods: {
      legacyBlackHoleDiameter: 0.492,
      legacyDiskDiameter: 1.74,
      legacyLensDiameter: 2.5,
    },
    shot: {
      fov: [56, 70],
      from: [
        [-2.2, 1.75, -3.3],
        [-1, 1.15, 0],
      ],
      to: [
        [0, 1.75, -3.2],
        [-1, 1.15, 0],
      ],
    },
    text: "I've been writing it up as shrinkage.",
  },
  {
    cut: true,
    film: 5,
    hole: { from: 0.85, to: 1.2 },
    id: 'swallow',
    shelves: { from: 0.2, over: 3 },
    look: 'Store - LG BH - CA',
    mods: {
      legacyBlackHoleDiameter: 0.688,
      legacyDiskDiameter: 2.4,
      legacyLensDiameter: 3.5,
    },
    shot: {
      fov: [66, 80],
      from: [
        [-1.15, 1.7, -3.6],
        [-1, 1.25, 0],
      ],
      shake: 0.035,
      to: [
        [-1.3, 1.8, -3.4],
        [-1, 1.25, 0],
      ],
    },
    text: 'Sometimes I wonder if it will swallow the whole store...',
  },
  {
    at: '03:51:19',
    beats: camBeats('LG BH').slice(0, 2),
    each: 1.9,
    film: 3.8,
    id: 'wetFloor',
    text: 'Corporate said to put out a wet floor sign.',
  },
  {
    at: '05:55:02',
    beats: camBeats('Day').reverse(),
    each: 1.4,
    film: 4.2,
    id: 'morning',
    text: "But then it's always gone by morning.",
  },
  {
    film: 4,
    id: 'midnight',
    look: 'Exterior - Day',
    shot: {
      fov: [48, 68],
      from: [
        [-4.6, 1.3, -2.8],
        [-5.6, 2.5, -8],
      ],
      to: [
        [0.6, 1, 5.4],
        [-5.4, 2.4, -8],
      ],
    },
    text: "And I'm back on at midnight.",
  },
  {
    film: 3.4,
    id: 'end',
    kind: 'end',
    look: 'Exterior - Day',
    shot: {
      fov: [48, 68],
      from: [
        [0.6, 1, 5.4],
        [-5.4, 2.4, -8],
      ],
      to: [
        [1.4, 1, 6.4],
        [-5.4, 2.4, -8],
      ],
    },
  },
];
