/* eslint-disable no-param-reassign */
import { memo, useLayoutEffect, useMemo } from 'react';

import { useThree } from '@react-three/fiber';

import {
  Color,
  DataTexture,
  DataUtils,
  EquirectangularReflectionMapping,
  HalfFloatType,
  RGBAFormat,
} from 'three/webgpu';

function skylight(mood) {
  const night = mood === 'night';
  const zenith = new Color(night ? '#384491' : '#8ab8ef');
  const horizon = new Color(
    { night: '#e4674a', mist: '#ddf6ff', sun: '#ffe3ac' }[mood]
  );
  const ground = new Color(
    { night: '#130e23', mist: '#2a393e', sun: '#50462b' }[mood]
  );
  const strip = zenith.clone().multiplyScalar(2.4);
  const c = new Color();
  const width = 256;
  const height = 128;
  const data = new Uint16Array(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    const altitude = Math.sin(Math.PI * (y / height - 0.5));
    for (let x = 0; x < width; x += 1) {
      const angle = (Math.PI * 2 * x) / width;
      const ridge =
        0.03 + 0.05 * Math.sin(angle * 5) + 0.024 * Math.cos(angle * 27);
      const glow = Math.max(0, Math.cos(angle - 2.45)) ** 12;
      if (altitude < ridge)
        c.copy(ground).multiplyScalar(0.68 + 0.38 * Math.sin(13 * angle));
      else {
        const band = Math.exp(-((altitude - 0.17) ** 2) * 65);
        c.copy(horizon)
          .lerp(zenith, Math.min(1, altitude * 2.2))
          .multiplyScalar((0.42 + band * 1.3 + glow * 3) * (night ? 0.65 : 1));
        if (Math.cos(angle * 4 + 0.4) > 0.94) c.add(strip);
      }
      const i = (x + y * width) * 4;
      data[i] = DataUtils.toHalfFloat(c.r);
      data[i + 1] = DataUtils.toHalfFloat(c.g);
      data[i + 2] = DataUtils.toHalfFloat(c.b);
      data[i + 3] = DataUtils.toHalfFloat(1);
    }
  }
  const map = new DataTexture(data, width, height, RGBAFormat, HalfFloatType);
  map.mapping = EquirectangularReflectionMapping;
  map.needsUpdate = true;
  return map;
}

function Reflections({ mood }) {
  const scene = useThree((s) => s.scene);
  const map = useMemo(() => skylight(mood), [mood]);
  useLayoutEffect(() => {
    const old = scene.environment;
    scene.environment = map;
    return () => {
      scene.environment = old;
      map.dispose();
    };
  }, [scene, map]);
  return null;
}
export default memo(Reflections);
