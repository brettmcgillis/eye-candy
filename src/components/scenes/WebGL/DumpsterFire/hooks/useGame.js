import { create } from 'zustand';

import { demolition, lidSlam, stacking, survival } from '../utils/difficulties';
import { challenges } from '../utils/trickShots';

export const MODES = [
  {
    id: 'blast',

    unit: 'bricks',
    portrait: 'brick',
    name: 'Brick Blaster',
    mood: 'Fun',
    levels: demolition,
    hint: 'Tap the wall to knock bricks loose.',
    finish: 'Demolition report',
  },
  {
    id: 'tidy',
    gold: 1,
    unit: 'pieces',
    portrait: 'bucket',
    name: 'Clean Up Your Mess',
    mood: 'Relaxed',
    cleanup: true,
    hint: 'Tap the litter to toss it. Take your time.',
    finish: 'Spotless.',
  },
  {
    id: 'rush',
    levels: survival,
    unit: 'seconds',
    portrait: 'garbage-bag-1',
    name: 'Everything Is Fine',
    mood: 'Anxious',
    cleanup: true,
    waves: true,
    hint: 'Tap litter fast. A full street ends the run.',
    finish: 'Everything was fine.',
  },
  {
    id: 'tricks',
    gold: 14,
    unit: 'throws',
    portrait: 'beer-case-1',
    name: 'Trash Trick Shots',
    mood: 'Skill',
    hint: 'Pull back to aim. Release to throw. Seven challenges.',
    finish: 'Trick shots complete!',
    challenges,
  },
  {
    id: 'tower',
    levels: stacking,
    unit: 'm',
    portrait: 'cardboard-box-3',
    name: 'Tower of Trash',
    mood: 'Stack',
    tower: true,
    hint: 'Tap to drop from the swinging crane. 3 spills ends the run.',
    finish: 'Tower report',
  },
  {
    id: 'lids',
    levels: lidSlam,
    unit: 'pts',
    portrait: 'floppy-disk',
    name: 'Lid Slam',
    mood: 'Reflex',
    lids: true,
    hint: 'Tap left/right to slam lids. Catch trash, deflect red hazards!',
    finish: 'Lid slam complete!',
  },
];

const initial = {
  mode: null,
  lit: false,
  title: false,
  intro: false,
  menu: false,
  finished: false,
  countdown: null,
  newRecord: false,
  callout: null,
  holeShots: [],
  shots: 0,
  score: 0,
  total: 0,
  strikes: 0,
  currentItem: null,
  nextItem: null,
  leftLidOpen: true,
  rightLidOpen: true,
  feedback: '',
  seconds: 0,
  load: 0,
};

const useGame = create((set, get) => ({
  ...initial,
  round: 0,
  start: (mode = null) =>
    set({
      ...initial,
      mode,
      countdown:
        mode?.waves || mode?.lineup || mode?.tower || mode?.lids ? 3 : null,
      round: get().round + 1,
    }),
  toggleLid: (side) =>
    set(
      side === 'left'
        ? { leftLidOpen: !get().leftLidOpen }
        : { rightLidOpen: !get().rightLidOpen }
    ),
  showTitle: () => set({ title: true, intro: true, menu: true }),
  openMenu: () => set({ title: false, menu: true }),
  toggleMenu: () => set({ menu: !get().menu, title: false, intro: false }),
  takeShot: () => {
    const { mode, menu, finished, countdown, shots } = get();
    if (menu || finished || typeof countdown === 'number') return false;
    if (!mode) return true;
    if (!mode.lineup || shots >= mode.lineup.length) return false;
    set({ shots: shots + 1 });
    return true;
  },
}));

export default useGame;
