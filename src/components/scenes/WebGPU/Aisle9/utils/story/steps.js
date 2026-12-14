import { STEPS } from '../../data/script';
import { PRESETS, SETTING_OUTDOOR } from '../../presets/presets';

const LOOK_CACHE = new Map();

export function getSteps(film) {
  return STEPS.filter((step) =>
    film ? step.film && !step.explore : step.only !== 'film'
  );
}

// A step with one of its beats laid over it: what is on screen right now.
export function resolveMoment(step, beat = 0) {
  return step.beats ? { ...step, ...step.beats[beat] } : step;
}

// One stable object per distinct look, so moving between steps that share a
// look re-renders nothing in the stage.
export function getLook({ at, look, mods, on }) {
  const key = JSON.stringify([look, at, mods, on]);
  if (!LOOK_CACHE.has(key)) {
    LOOK_CACHE.set(key, {
      ...PRESETS[look],
      ...(at && { recordingStartTime: at }),
      ...(on && { recordingStartDate: on }),
      ...mods,
    });
  }
  return LOOK_CACHE.get(key);
}

export function isOutdoor(look) {
  return PRESETS[look].setting === SETTING_OUTDOOR;
}

export function isCctv(look) {
  return PRESETS[look].surveillanceOverlayEnabled;
}

// How the screen is hidden while the scene changes underneath: security cams
// switch through static, spliced recordings through a flash of it, everything else cuts through black, and a camera
// move inside one look needs no cover at all.
export function getCover(from, to) {
  if (to.spliced && from.id === to.id) return 'splice';
  if (isCctv(to.look)) {
    return from.look === to.look && from.label === to.label ? null : 'static';
  }
  if (from.id === to.id) return null;
  return from.look === to.look && !to.cut && from.mods === to.mods
    ? null
    : 'black';
}
