import { textureFile } from '@utils/appUtils';

const SETS = {
  brick: { id: 'red_brick', disp: true },
  brickDark: { id: 'red_brick_03', disp: true },
  paintedBrick: { id: 'painted_worn_brick', disp: true },
  greenMetal: { id: 'green_metal_rust' },
  rustyMetal: { id: 'rusty_metal_02' },
  shutter: { id: 'rusted_shutter', disp: true },
  concrete: { id: 'concrete_floor_worn_001' },
  pavement: { id: 'concrete_pavement' },
};

export const SURFACE_NAMES = Object.keys(SETS);

export function surfacePaths(name) {
  const { id, disp } = SETS[name];
  const base = (map) => textureFile(`urbanWildlife/${id}/${map}.jpg`);
  const paths = {
    diff: base('diff'),
    rough: base('rough'),
    nor: base('nor_gl'),
  };
  if (disp) paths.disp = base('disp');
  return paths;
}

export const ALL_SURFACE_PATHS = SURFACE_NAMES.flatMap((n) =>
  Object.values(surfacePaths(n))
);
