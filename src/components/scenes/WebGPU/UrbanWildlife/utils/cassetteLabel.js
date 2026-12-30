import { CanvasTexture, SRGBColorSpace } from 'three';

const SCALE = 4;
const LABELS = [
  { x: 122, y: 136, w: 54, h: 120, turn: -1, side: 'B' },
  { x: 176, y: 136, w: 54, h: 120, turn: 1, side: 'A' },
];
const WINDOW = { x: 22, y: 21.5, w: 76, h: 20 };
const PAPER = '#cbbd9e';
const INK = '#16120f';
const RED = '#b3241c';

function toLabelSpace(ctx, { x, y, w, h, turn }) {
  if (turn < 0) {
    ctx.translate(x, y + h);
    ctx.rotate(-Math.PI / 2);
  } else {
    ctx.translate(x + w, y);
    ctx.rotate(Math.PI / 2);
  }
}

function paintLabel(ctx, label) {
  const L = label.h;
  const H = label.w;
  ctx.save();
  ctx.beginPath();
  ctx.rect(label.x, label.y, label.w, label.h);
  ctx.clip();
  toLabelSpace(ctx, label);
  ctx.translate(0, label.w);
  ctx.scale(1, -1);

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, L, H);
  ctx.roundRect(WINDOW.x, WINDOW.y, WINDOW.w, WINDOW.h, WINDOW.h / 2);
  ctx.clip('evenodd');
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, L, H);
  ctx.fillStyle = INK;
  ctx.fillRect(0, 0, L, 12);
  ctx.fillStyle = RED;
  ctx.fillRect(0, 12, L, 1.2);
  ctx.fillRect(0, H - 4, L, 2);

  ctx.fillStyle = PAPER;
  ctx.font = '900 8.4px Impact, "Arial Black", sans-serif';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  ctx.fillText('VANIER SHANK', L / 2, 6.4);

  ctx.fillStyle = INK;
  ctx.font = 'italic 700 6.4px "Marker Felt", "Comic Sans MS", cursive';
  ctx.textAlign = 'center';
  ctx.fillText('urban wildlife', L / 2, 48);
  ctx.font = '700 4.6px "Courier New", monospace';
  ctx.fillText('demo', 109, 29);
  ctx.fillText('’26', 109, 35);
  ctx.fillStyle = RED;
  ctx.font = '900 12px Impact, "Arial Black", sans-serif';
  ctx.fillText(label.side, 11, 32);
  ctx.restore();
  ctx.restore();
}

export default function createCassetteLabel(source) {
  const canvas = document.createElement('canvas');
  canvas.width = source.width * SCALE;
  canvas.height = source.height * SCALE;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  ctx.scale(SCALE, SCALE);
  ctx.drawImage(source, 0, 0, source.width, source.height);
  LABELS.forEach((label) => paintLabel(ctx, label));
  const tex = new CanvasTexture(canvas);
  tex.flipY = false;
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}
