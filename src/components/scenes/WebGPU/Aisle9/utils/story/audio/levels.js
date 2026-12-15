import { getLook, isCctv, isOutdoor } from '../steps';

const MUZAK = 0.4;
const FULL_RUMBLE = 0.75;
const INDOORS = { coolers: 0.08, hum: 0.15, night: 0.05 };
const OUTDOORS = { coolers: 0, hum: 0.02, night: 0.7 };

// What each place sounds like: which layers are there, and how the store's
// muzak reaches it.
const ROOMS = {
  camera: {
    ...INDOORS,
    coolers: 0.06,
    muzak: MUZAK * 0.9,
    muzakCut: 3500,
    muzakThin: 500,
  },
  closed: { ...OUTDOORS, muzak: 0, muzakCut: 300, muzakThin: 20 },
  far: { ...OUTDOORS, muzak: MUZAK * 0.06, muzakCut: 380, muzakThin: 60 },
  inside: { ...INDOORS, muzak: MUZAK, muzakCut: 20000, muzakThin: 20 },
  outside: { ...OUTDOORS, muzak: MUZAK * 0.12, muzakCut: 450, muzakThin: 60 },
};

// By day the doors are open, and the muzak gets out.
const OPENING_TIME = { muzak: MUZAK * 0.6, muzakCut: 1800, night: 1 };

function getRoom(look) {
  const cctv = isCctv(look);
  if (!isOutdoor(look)) return cctv ? ROOMS.camera : ROOMS.inside;
  if (/^(Back Alley|Stock Room)/u.test(look)) return ROOMS.closed;
  return cctv ? ROOMS.far : ROOMS.outside;
}

// How loud each layer of the mix should be for what is on screen.
export default function getLevels(moment) {
  const { look } = moment;
  const preset = getLook(moment);
  const lens = preset.blackHoleEnabled ? preset.legacyLensDiameter : 0;
  const night = preset.skyboxMode === 'night';
  const outdoor = isOutdoor(look);
  return {
    crickets: outdoor && night ? 1 : 0,
    rumble: Math.min(lens / 3.5, 1) * (isCctv(look) ? 0.45 : 1) * FULL_RUMBLE,
    ...getRoom(look),
    ...(outdoor && !night && OPENING_TIME),
  };
}

// The video is heard once, often on a phone speaker, so its range is tighter
// than the site's: a small black hole already carries, and the night air is
// not lost. Goes with the gain in scripts/aisle9-film.mjs.
export const toFilmLevels = (levels) => ({
  ...levels,
  crickets: levels.crickets * 1.5,
  night: levels.night * 1.4,
  rumble: 0.42 * (levels.rumble / FULL_RUMBLE) ** 0.39,
});
