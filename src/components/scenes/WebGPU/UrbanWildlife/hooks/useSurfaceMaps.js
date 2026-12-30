import { useMemo } from 'react';

import { useTexture } from '@react-three/drei';

import { NoColorSpace, RepeatWrapping, SRGBColorSpace } from 'three';

import {
  ALL_SURFACE_PATHS,
  SURFACE_NAMES,
  surfacePaths,
} from '../utils/alley/surfaces';

useTexture.preload(ALL_SURFACE_PATHS);

export default function useSurfaceMaps() {
  const textures = useTexture(ALL_SURFACE_PATHS);
  return useMemo(() => {
    const byPath = new Map(ALL_SURFACE_PATHS.map((p, i) => [p, textures[i]]));
    return Object.fromEntries(
      SURFACE_NAMES.map((name) => {
        const maps = {};
        Object.entries(surfacePaths(name)).forEach(([key, path]) => {
          const t = byPath.get(path);
          t.wrapS = RepeatWrapping;
          t.wrapT = RepeatWrapping;
          t.anisotropy = 8;
          t.colorSpace = key === 'diff' ? SRGBColorSpace : NoColorSpace;
          maps[key] = t;
        });
        return [name, maps];
      })
    );
  }, [textures]);
}
