import * as THREE from 'three';

import { mulberry32 } from '@utils/noise2d';

const WIDTH = 2048;
const HEIGHT = 1024;

function fitFont(ctx, lines, family, maxWidth, maxHeight) {
  let size = maxHeight / lines.length;
  ctx.font = `${size}px "${family}"`;
  const widest = Math.max(...lines.map((l) => ctx.measureText(l).width));
  if (widest > maxWidth) size *= maxWidth / widest;
  return size;
}

function drawDrips(ctx, rng, lines, size, lineY, color) {
  ctx.strokeStyle = color;
  ctx.lineCap = 'round';
  lines.forEach((line, i) => {
    const { width } = ctx.measureText(line);
    const count = Math.round(width / (size * 0.35));
    for (let d = 0; d < count; d += 1) {
      const keep = rng() <= 0.55;
      const x = WIDTH / 2 - width / 2 + rng() * width;
      const y0 = lineY[i] + size * 0.12;
      const len = size * (0.08 + rng() ** 2 * 0.9);
      ctx.lineWidth = size * (0.025 + rng() * 0.03);
      if (keep) {
        ctx.beginPath();
        ctx.moveTo(x, y0);
        ctx.lineTo(x, y0 + len);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(x, y0 + len, ctx.lineWidth * 0.75, 0, Math.PI * 2);
        ctx.fillStyle = color;
        ctx.fill();
      }
    }
  });
}

export default function graffitiTexture({
  text,
  family,
  fill,
  fill2,
  outline,
  highlight,
  seed = 7,
}) {
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext('2d');
  const rng = mulberry32(seed);
  const lines = text.split(/\\n|\n/).filter(Boolean);
  if (!lines.length) lines.push(' ');

  const size = fitFont(ctx, lines, family, WIDTH * 0.84, HEIGHT * 0.78);
  const lineHeight = size * 0.92;
  const top = HEIGHT / 2 - (lineHeight * (lines.length - 1)) / 2;
  const lineY = lines.map((_, i) => top + i * lineHeight);

  ctx.font = `${size}px "${family}"`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';

  ctx.save();
  ctx.translate(WIDTH / 2, HEIGHT / 2);
  ctx.rotate(-0.06);
  ctx.translate(-WIDTH / 2, -HEIGHT / 2);

  ctx.shadowColor = outline;
  ctx.shadowBlur = size * 0.12;
  ctx.strokeStyle = outline;
  ctx.lineWidth = size * 0.16;
  lines.forEach((l, i) => ctx.strokeText(l, WIDTH / 2, lineY[i]));
  ctx.shadowBlur = 0;

  drawDrips(ctx, rng, lines, size, lineY, outline);

  const gradient = ctx.createLinearGradient(
    0,
    lineY[0] - size / 2,
    0,
    lineY[lineY.length - 1] + size / 2
  );
  gradient.addColorStop(0, fill);
  gradient.addColorStop(1, fill2);
  ctx.fillStyle = gradient;
  lines.forEach((l, i) => ctx.fillText(l, WIDTH / 2, lineY[i]));

  ctx.globalCompositeOperation = 'source-atop';
  ctx.fillStyle = highlight;
  lines.forEach((l, i) =>
    ctx.fillText(l, WIDTH / 2 - size * 0.035, lineY[i] - size * 0.045)
  );
  ctx.fillStyle = gradient;
  lines.forEach((l, i) =>
    ctx.fillText(l, WIDTH / 2 + size * 0.01, lineY[i] + size * 0.01)
  );

  ctx.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 2200; i += 1) {
    ctx.globalAlpha = 0.15 + rng() * 0.5;
    ctx.beginPath();
    ctx.arc(rng() * WIDTH, rng() * HEIGHT, 1 + rng() * 5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

export const GRAFFITI_ASPECT = WIDTH / HEIGHT;
