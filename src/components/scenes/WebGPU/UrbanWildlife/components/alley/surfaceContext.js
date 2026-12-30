import { createContext, useContext } from 'react';

import createSurfaceMaterial from '../../utils/alley/surfaceMaterial';

export const SURFACE_LOOKS = {
  doorMetal: ['greenMetal', { tile: 1.1, tint: '#d4e6d8', metalness: 0.05 }],
  darkMetal: [
    'rustyMetal',
    { tile: 0.7, tint: '#3b3e41', metalness: 0.55, roughness: 0.9 },
  ],
  steel: [
    'rustyMetal',
    { tile: 0.8, tint: '#a3a8ab', metalness: 0.6, roughness: 0.85 },
  ],
  casing: ['rustyMetal', { tile: 0.9, tint: '#c8c3b6', metalness: 0.25 }],
  concrete: ['concrete', { tile: 1.6, tint: '#a9a49c' }],
  pavement: ['pavement', { tile: 1.8, tint: '#9a968f' }],
  shutter: ['shutter', { tile: 1.8, metalness: 0.4 }],
  facade: ['paintedBrick', { tile: 1.8, tint: '#8f8476' }],
  facadeDark: ['brickDark', { tile: 1.2, tint: '#9a8a80' }],
};

export function createSurfaceSet(maps) {
  return Object.fromEntries(
    Object.entries(SURFACE_LOOKS).map(([key, [set, opts]]) => [
      key,
      createSurfaceMaterial(maps[set], opts),
    ])
  );
}

export const SurfaceContext = createContext(null);

export function useSurface(name) {
  return useContext(SurfaceContext)[name];
}
