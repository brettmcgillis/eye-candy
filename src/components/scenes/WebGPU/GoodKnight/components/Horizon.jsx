import React, { memo, useEffect, useMemo } from 'react';

import {
  BufferGeometry,
  Color,
  DoubleSide,
  Float32BufferAttribute,
} from 'three/webgpu';

import { mulberry32 } from '@utils/noise2d';

function forest(mood) {
  const rng = mulberry32(913);
  const xyz = [];
  const rgb = [];
  const base = new Color(
    { sun: '#414932', mist: '#23373d', night: '#0e0b1b' }[mood]
  );
  const point = (angle, r, y, tone) => {
    xyz.push(Math.cos(angle) * r, y, Math.sin(angle) * r);
    rgb.push(base.r * tone, base.g * tone, base.b * tone);
  };
  for (let layer = 0; layer < 3; layer += 1) {
    const r = 4.45 + 1.58 * layer;
    const elevation = (a) =>
      0.16 +
      layer * 0.41 +
      (0.1 + 0.17 * layer) * Math.sin(a * 4 + layer * 3) +
      0.08 * Math.cos(11 * a) +
      0.035 * Math.cos(41 * a + layer);
    const n = 640;
    const step = (Math.PI * 2) / n;
    for (let i = 0; i < n; i += 1) {
      const a = i * step;
      const y = elevation(a);
      const b = a + step;
      point(a, r, -0.1, 0.25);
      point(a, r, y, 1);
      point(b, r, elevation(b), 1);
      point(a, r, -0.1, 0.25);
      point(b, r, elevation(b), 1);
      point(b, r, -0.1, 0.25);
      const height =
        (0.06 + rng() ** 3 * 0.64) *
        (0.8 + 0.5 * Math.cos(17 * a)) *
        (layer ? 1 : 0.38);
      const tone = 0.4 + rng() * 0.6;
      for (let j = 0; j < 5; j += 1) {
        const k = 1 - j / 6;
        const w = (height * k * (0.13 + rng() * 0.1)) / r;
        const h = y + height * (1 - k) - 0.04;
        point(a - w, r, h, tone);
        point(a + w, r, h + height * 0.04, tone);
        point(a, r, h + height * (k * 0.26 + 0.18), tone + 0.3);
      }
    }
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(xyz, 3));
  geo.setAttribute('color', new Float32BufferAttribute(rgb, 3));
  return geo;
}

function Horizon({ mood }) {
  const geometry = useMemo(() => forest(mood), [mood]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <mesh geometry={geometry}>
      <meshBasicMaterial vertexColors side={DoubleSide} />
    </mesh>
  );
}
export default memo(Horizon);
