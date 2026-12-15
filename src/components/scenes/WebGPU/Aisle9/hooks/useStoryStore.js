import { create } from 'zustand';

import { readQueryParam } from '@utils/queryParams';

import { getCover, getSteps, resolveMoment } from '../utils/story/steps';

export const isFilm = () => readQueryParam('film') !== null;

const fresh = {
  beat: 0,
  checked: [],
  find: null,
  goalDone: false,
  revealed: false,
  startedAt: null,
};

// `index`/`beat` are what is on screen. A change is requested first, waits
// under a cover while the stage swaps, and only starts its clock once the new
// look is drawing.
const useStoryStore = create((set, get) => ({
  ...fresh,
  cover: 'black',
  film: false,
  index: 0,
  pending: null,
  queued: false,
  steps: getSteps(false),

  open(film) {
    set({
      ...fresh,
      cover: 'black',
      film,
      index: 0,
      pending: null,
      queued: false,
      steps: getSteps(film),
    });
  },

  request(index, beat = 0) {
    const { beat: fromBeat, index: fromIndex, pending, steps } = get();
    if (pending || !steps[index]) return;
    const cover = getCover(
      resolveMoment(steps[fromIndex], fromBeat),
      resolveMoment(steps[index], beat)
    );
    set({ cover, pending: { beat, index, since: performance.now() } });
  },

  commit() {
    const { index: from, pending } = get();
    if (!pending) return;
    const { beat, index } = pending;
    set(
      index === from
        ? { beat, pending: null, settling: true }
        : { ...fresh, beat, index, pending: null, settling: true }
    );
  },

  begin() {
    const { queued, startedAt } = get();
    set({
      cover: null,
      queued: false,
      settling: false,
      startedAt: startedAt ?? performance.now(),
    });
    if (queued) get().next();
  },

  next() {
    const { cover, index, request, revealed, steps } = get();
    // The title answers a press made while its first frames were still drawing.
    if (cover && index === 0) set({ queued: true });
    if (cover) return;
    if (steps[index].text && !revealed) set({ revealed: true });
    else request(index + 1);
  },

  back() {
    const { cover, index, request } = get();
    if (!cover && index > 1) request(index - 1);
  },

  turnFeed(direction) {
    const { beat, index, request, steps } = get();
    const count = steps[index].beats.length;
    request(index, (beat + direction + count) % count);
  },

  check(spot) {
    const { checked, index, steps } = get();
    if (checked.includes(spot)) return;
    const next = [...checked, spot];
    set({
      checked: next,
      goalDone: next.length === steps[index].checkpoints.length,
    });
  },

  // null out of reach, 'near' within it, 'open' while looking at it.
  nearFind(near) {
    const { find } = get();
    if (find !== 'open' && (find === 'near') !== near)
      set({ find: near ? 'near' : null });
  },
  openFind: () => set({ find: 'open' }),
  closeFind: () => set({ find: 'near' }),

  finishGoal: () => set({ goalDone: true }),
  reveal: () => set({ revealed: true }),
}));

export default useStoryStore;
