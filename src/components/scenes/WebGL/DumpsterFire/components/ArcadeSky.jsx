import React, { memo, useEffect, useMemo } from 'react';

import { useThree } from '@react-three/fiber';

import { CanvasTexture, NearestFilter, SRGBColorSpace } from 'three';

function skyline(aspect) {
  const canvas = document.createElement('canvas');
  const width = Math.round(300 * Math.min(aspect, 3));
  canvas.width = width;
  canvas.height = 300;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createLinearGradient(0, 0, 0, 147);
  gradient.addColorStop(0, '#343a94');
  gradient.addColorStop(0.48, '#bb70bb');
  gradient.addColorStop(0.8, '#ff9a69');
  gradient.addColorStop(1, '#ffd285');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, 300);
  let seed = 64;
  function roll(max) {
    seed = (seed * 16807) % 2147483647;
    return Math.floor((seed * max) / 2147483647);
  }
  ctx.fillStyle = '#fff7c9';
  for (let i = 0; i < width / 6; i += 1)
    ctx.fillRect(roll(width), roll(75), 1, 1);
  const sun = Math.round(width * 0.24);
  ctx.beginPath();
  ctx.arc(sun, 99, 20, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffd19899';
  for (let i = 0; i < width / 10; i += 1)
    ctx.fillRect(roll(width), 78 + roll(42), 12 + roll(25), 1 + roll(2));
  ['#ae608c', '#6d518b', '#393c74'].forEach((color, layer) => {
    let x = -8;
    while (x < width) {
      const w = 9 + roll(22);
      const top = 80 + layer * 16 + roll(34);
      ctx.fillStyle = color;
      ctx.fillRect(x, top, w, 300 - top);
      if (roll(3) === 1) {
        ctx.fillRect(x + 3, top - 5, w - 7, 5);
        ctx.fillRect(x + 6, top - 12, 1, 8);
      }
      ctx.fillStyle = '#1f215333';
      ctx.fillRect(x, top, Math.floor(w / 3), 72);
      ctx.fillStyle = layer === 2 ? '#ffc985' : '#ffdfa266';
      for (let y = top + 3; y < 151; y += 5) {
        for (let j = x + 3; j < x + w - 2; j += 4)
          if (roll(5) === 0) ctx.fillRect(j, y, 2, 2);
      }
      x += w;
    }
  });
  const road = ctx.createLinearGradient(0, 142, 0, 300);
  road.addColorStop(0, '#3c406f');
  road.addColorStop(1, '#12142e');
  ctx.fillStyle = road;
  ctx.fillRect(0, 151, width, 149);
  ctx.fillStyle = '#ffb661';
  for (let j = 0; j < width; j += 52) ctx.fillRect(j, 249, 31, 2);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.magFilter = NearestFilter;
  return texture;
}

export default memo(function ArcadeSky() {
  const aspect = useThree((s) => s.size.width / s.size.height);
  const texture = useMemo(() => skyline(aspect), [aspect]);
  useEffect(() => () => texture.dispose(), [texture]);
  return <primitive attach="background" object={texture} />;
});
