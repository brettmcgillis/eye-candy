import * as THREE from 'three';

const WIDTH = 1024;
const HEIGHT = 384;

export const NEON_ASPECT = WIDTH / HEIGHT;

export default function neonTexture(text) {
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  let size = HEIGHT * 0.62;
  const font = (s) =>
    `italic 700 ${s}px "Trebuchet MS", "Helvetica Neue", sans-serif`;
  ctx.font = font(size);
  const measured = ctx.measureText(text).width;
  if (measured > WIDTH * 0.82) size *= (WIDTH * 0.82) / measured;
  ctx.font = font(size);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  const x = WIDTH / 2;
  const y = HEIGHT / 2;
  const tube = Math.max(4, size * 0.05);

  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = 'rgb(255,0,0)';
  ctx.shadowColor = 'rgb(255,0,0)';
  ctx.shadowBlur = size * 0.35;
  ctx.lineWidth = tube * 2.4;
  ctx.strokeText(text, x, y);
  ctx.shadowBlur = size * 0.12;
  ctx.strokeText(text, x, y);

  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgb(0,255,0)';
  ctx.lineWidth = tube * 0.55;
  ctx.strokeText(text, x, y);

  ctx.globalCompositeOperation = 'source-over';
  ctx.strokeStyle = 'rgb(0,0,255)';
  ctx.lineWidth = 6;
  ctx.strokeRect(14, 14, WIDTH - 28, HEIGHT - 28);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.NoColorSpace;
  return texture;
}
