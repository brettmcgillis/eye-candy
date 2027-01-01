import { signedDistanceField } from './rasterize';

// Bold geometric vector-stroke fallback font (normalized [0..1] x [0..1], +Y down)
// used in headless Node environments where Canvas2D is unavailable.
const GLYPHS = {
  A: [
    [
      [0.08, 1],
      [0.5, 0],
      [0.92, 1],
    ],
    [
      [0.24, 0.66],
      [0.76, 0.66],
    ],
  ],
  B: [
    [
      [0.14, 0],
      [0.14, 1],
    ],
    [
      [0.14, 0],
      [0.64, 0],
      [0.84, 0.14],
      [0.84, 0.34],
      [0.64, 0.48],
      [0.14, 0.48],
    ],
    [
      [0.14, 0.48],
      [0.68, 0.48],
      [0.88, 0.64],
      [0.88, 0.84],
      [0.68, 1],
      [0.14, 1],
    ],
  ],
  C: [
    [
      [0.88, 0.2],
      [0.68, 0],
      [0.32, 0],
      [0.12, 0.22],
      [0.12, 0.78],
      [0.32, 1],
      [0.68, 1],
      [0.88, 0.8],
    ],
  ],
  D: [
    [
      [0.14, 0],
      [0.14, 1],
      [0.58, 1],
      [0.86, 0.76],
      [0.86, 0.24],
      [0.58, 0],
      [0.14, 0],
    ],
  ],
  E: [
    [
      [0.84, 0],
      [0.16, 0],
      [0.16, 1],
      [0.84, 1],
    ],
    [
      [0.16, 0.48],
      [0.74, 0.48],
    ],
  ],
  F: [
    [
      [0.84, 0],
      [0.16, 0],
      [0.16, 1],
    ],
    [
      [0.16, 0.48],
      [0.74, 0.48],
    ],
  ],
  G: [
    [
      [0.88, 0.2],
      [0.68, 0],
      [0.32, 0],
      [0.12, 0.22],
      [0.12, 0.78],
      [0.32, 1],
      [0.72, 1],
      [0.88, 0.82],
      [0.88, 0.54],
      [0.54, 0.54],
    ],
  ],
  H: [
    [
      [0.14, 0],
      [0.14, 1],
    ],
    [
      [0.86, 0],
      [0.86, 1],
    ],
    [
      [0.14, 0.48],
      [0.86, 0.48],
    ],
  ],
  I: [
    [
      [0.24, 0],
      [0.76, 0],
    ],
    [
      [0.5, 0],
      [0.5, 1],
    ],
    [
      [0.24, 1],
      [0.76, 1],
    ],
  ],
  J: [
    [
      [0.3, 0],
      [0.82, 0],
    ],
    [
      [0.68, 0],
      [0.68, 0.78],
      [0.5, 1],
      [0.24, 1],
      [0.12, 0.82],
    ],
  ],
  K: [
    [
      [0.16, 0],
      [0.16, 1],
    ],
    [
      [0.86, 0],
      [0.18, 0.54],
    ],
    [
      [0.38, 0.42],
      [0.88, 1],
    ],
  ],
  L: [
    [
      [0.18, 0],
      [0.18, 1],
      [0.86, 1],
    ],
  ],
  M: [
    [
      [0.1, 1],
      [0.1, 0],
      [0.5, 0.58],
      [0.9, 0],
      [0.9, 1],
    ],
  ],
  N: [
    [
      [0.14, 1],
      [0.14, 0],
      [0.86, 1],
      [0.86, 0],
    ],
  ],
  O: [
    [
      [0.34, 0],
      [0.66, 0],
      [0.88, 0.24],
      [0.88, 0.76],
      [0.66, 1],
      [0.34, 1],
      [0.12, 0.76],
      [0.12, 0.24],
      [0.34, 0],
    ],
  ],
  P: [
    [
      [0.16, 1],
      [0.16, 0],
      [0.66, 0],
      [0.86, 0.16],
      [0.86, 0.38],
      [0.66, 0.54],
      [0.16, 0.54],
    ],
  ],
  Q: [
    [
      [0.34, 0],
      [0.66, 0],
      [0.88, 0.24],
      [0.88, 0.76],
      [0.66, 1],
      [0.34, 1],
      [0.12, 0.76],
      [0.12, 0.24],
      [0.34, 0],
    ],
    [
      [0.58, 0.7],
      [0.94, 1.04],
    ],
  ],
  R: [
    [
      [0.16, 1],
      [0.16, 0],
      [0.66, 0],
      [0.86, 0.16],
      [0.86, 0.36],
      [0.66, 0.52],
      [0.16, 0.52],
    ],
    [
      [0.52, 0.52],
      [0.88, 1],
    ],
  ],
  S: [
    [
      [0.84, 0.18],
      [0.66, 0],
      [0.32, 0],
      [0.14, 0.16],
      [0.14, 0.34],
      [0.34, 0.48],
      [0.66, 0.54],
      [0.86, 0.68],
      [0.86, 0.84],
      [0.66, 1],
      [0.3, 1],
      [0.12, 0.82],
    ],
  ],
  T: [
    [
      [0.08, 0],
      [0.92, 0],
    ],
    [
      [0.5, 0],
      [0.5, 1],
    ],
  ],
  U: [
    [
      [0.14, 0],
      [0.14, 0.76],
      [0.34, 1],
      [0.66, 1],
      [0.86, 0.76],
      [0.86, 0],
    ],
  ],
  V: [
    [
      [0.1, 0],
      [0.5, 1],
      [0.9, 0],
    ],
  ],
  W: [
    [
      [0.06, 0],
      [0.24, 1],
      [0.5, 0.38],
      [0.76, 1],
      [0.94, 0],
    ],
  ],
  X: [
    [
      [0.12, 0],
      [0.88, 1],
    ],
    [
      [0.88, 0],
      [0.12, 1],
    ],
  ],
  Y: [
    [
      [0.1, 0],
      [0.5, 0.5],
      [0.9, 0],
    ],
    [
      [0.5, 0.5],
      [0.5, 1],
    ],
  ],
  Z: [
    [
      [0.12, 0],
      [0.88, 0],
      [0.12, 1],
      [0.88, 1],
    ],
  ],
  0: [
    [
      [0.34, 0],
      [0.66, 0],
      [0.86, 0.24],
      [0.86, 0.76],
      [0.66, 1],
      [0.34, 1],
      [0.14, 0.76],
      [0.14, 0.24],
      [0.34, 0],
    ],
    [
      [0.22, 0.8],
      [0.78, 0.2],
    ],
  ],
  1: [
    [
      [0.28, 0.2],
      [0.52, 0],
      [0.52, 1],
    ],
    [
      [0.24, 1],
      [0.8, 1],
    ],
  ],
  2: [
    [
      [0.16, 0.22],
      [0.34, 0],
      [0.68, 0],
      [0.86, 0.18],
      [0.86, 0.36],
      [0.14, 1],
      [0.88, 1],
    ],
  ],
  3: [
    [
      [0.16, 0.16],
      [0.36, 0],
      [0.68, 0],
      [0.86, 0.18],
      [0.86, 0.34],
      [0.62, 0.48],
      [0.42, 0.48],
    ],
    [
      [0.62, 0.48],
      [0.86, 0.64],
      [0.86, 0.84],
      [0.68, 1],
      [0.34, 1],
      [0.14, 0.84],
    ],
  ],
  4: [
    [
      [0.72, 1],
      [0.72, 0],
      [0.12, 0.66],
      [0.9, 0.66],
    ],
  ],
  5: [
    [
      [0.84, 0],
      [0.18, 0],
      [0.16, 0.46],
      [0.66, 0.46],
      [0.86, 0.62],
      [0.86, 0.84],
      [0.66, 1],
      [0.3, 1],
      [0.14, 0.84],
    ],
  ],
  6: [
    [
      [0.82, 0.14],
      [0.62, 0],
      [0.34, 0],
      [0.14, 0.28],
      [0.14, 0.78],
      [0.34, 1],
      [0.68, 1],
      [0.86, 0.8],
      [0.86, 0.62],
      [0.66, 0.46],
      [0.14, 0.46],
    ],
  ],
  7: [
    [
      [0.14, 0],
      [0.88, 0],
      [0.36, 1],
    ],
  ],
  8: [
    [
      [0.34, 0],
      [0.66, 0],
      [0.84, 0.16],
      [0.84, 0.34],
      [0.66, 0.48],
      [0.34, 0.48],
      [0.16, 0.34],
      [0.16, 0.16],
      [0.34, 0],
    ],
    [
      [0.34, 0.48],
      [0.66, 0.48],
      [0.86, 0.64],
      [0.86, 0.84],
      [0.66, 1],
      [0.34, 1],
      [0.14, 0.84],
      [0.14, 0.64],
      [0.34, 0.48],
    ],
  ],
  9: [
    [
      [0.86, 0.54],
      [0.34, 0.54],
      [0.14, 0.38],
      [0.14, 0.18],
      [0.34, 0],
      [0.66, 0],
      [0.86, 0.22],
      [0.86, 0.74],
      [0.66, 1],
      [0.32, 1],
      [0.16, 0.88],
    ],
  ],
  '!': [
    [
      [0.5, 0],
      [0.5, 0.68],
    ],
    [
      [0.5, 0.94],
      [0.5, 0.98],
    ],
  ],
  '?': [
    [
      [0.18, 0.22],
      [0.34, 0],
      [0.68, 0],
      [0.84, 0.18],
      [0.84, 0.36],
      [0.5, 0.56],
      [0.5, 0.7],
    ],
    [
      [0.5, 0.94],
      [0.5, 0.98],
    ],
  ],
  '.': [
    [
      [0.5, 0.9],
      [0.5, 0.98],
    ],
  ],
  ',': [
    [
      [0.54, 0.86],
      [0.42, 1.08],
    ],
  ],
  '-': [
    [
      [0.2, 0.5],
      [0.8, 0.5],
    ],
  ],
  '+': [
    [
      [0.18, 0.5],
      [0.82, 0.5],
    ],
    [
      [0.5, 0.18],
      [0.5, 0.82],
    ],
  ],
  '/': [
    [
      [0.78, 0],
      [0.22, 1],
    ],
  ],
  ':': [
    [
      [0.5, 0.26],
      [0.5, 0.32],
    ],
    [
      [0.5, 0.78],
      [0.5, 0.84],
    ],
  ],
  "'": [
    [
      [0.52, 0.04],
      [0.46, 0.28],
    ],
  ],
  '&': [
    [
      [0.86, 1],
      [0.22, 0.34],
      [0.22, 0.14],
      [0.4, 0],
      [0.58, 0],
      [0.7, 0.14],
      [0.7, 0.28],
      [0.16, 0.68],
      [0.16, 0.86],
      [0.34, 1],
      [0.6, 1],
      [0.88, 0.62],
    ],
  ],
};

export function splitMessageLines(raw) {
  const cleaned = String(raw ?? '')
    .replace(/\|/gu, '\n')
    .trim();
  const text = cleaned || 'AGAR';
  const explicit = text
    .split(/\r?\n/u)
    .map((line) => line.trim())
    .filter(Boolean);
  if (explicit.length > 1) return explicit.slice(0, 4);

  const single = explicit[0] || 'AGAR';
  if (single.length <= 8 || !single.includes(' ')) return [single];

  const words = single.split(/\s+/u);
  const targetLines = single.length > 16 ? 3 : 2;
  const maxPerLine = Math.ceil(single.length / targetLines);
  const lines = [];
  let current = '';
  words.forEach((word) => {
    if (current && current.length + 1 + word.length > maxPerLine + 2) {
      lines.push(current);
      current = word;
    } else {
      current = current ? `${current} ${word}` : word;
    }
  });
  if (current) lines.push(current);
  return lines.slice(0, 4);
}

function drawCapsule(mask, n, x0, y0, x1, y1, radiusPx) {
  const out = mask;
  const pad = Math.ceil(radiusPx) + 1;
  const minX = Math.max(0, Math.floor(Math.min(x0, x1) - pad));
  const maxX = Math.min(n - 1, Math.ceil(Math.max(x0, x1) + pad));
  const minY = Math.max(0, Math.floor(Math.min(y0, y1) - pad));
  const maxY = Math.min(n - 1, Math.ceil(Math.max(y0, y1) + pad));
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len2 = Math.max(1e-6, dx * dx + dy * dy);
  const r2 = radiusPx * radiusPx;
  for (let py = minY; py <= maxY; py += 1) {
    const sy = py + 0.5;
    const row = py * n;
    for (let px = minX; px <= maxX; px += 1) {
      const sx = px + 0.5;
      let t = ((sx - x0) * dx + (sy - y0) * dy) / len2;
      if (t < 0) t = 0;
      else if (t > 1) t = 1;
      const ex = sx - (x0 + dx * t);
      const ey = sy - (y0 + dy * t);
      if (ex * ex + ey * ey <= r2) out[row + px] = 1;
    }
  }
}

function rasterizeCanvas(lines, n) {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = n;
  canvas.height = n;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;

  const baseSize = 120;
  const lineSpacing = 1.16;
  const fontFamily =
    '"Helvetica Neue", "Arial Black", "Inter", system-ui, -apple-system, sans-serif';
  ctx.font = `900 ${baseSize}px ${fontFamily}`;

  const widths = lines.map((line) =>
    Math.max(baseSize * 0.45, ctx.measureText(line).width)
  );
  const totalH = (lines.length - 1) * baseSize * lineSpacing + baseSize * 0.85;
  let maxRadius = 1;
  lines.forEach((_, idx) => {
    const cy = (idx - (lines.length - 1) * 0.5) * baseSize * lineSpacing;
    const yEdge = Math.max(
      Math.abs(cy - baseSize * 0.45),
      Math.abs(cy + baseSize * 0.45)
    );
    const r = Math.hypot(widths[idx] * 0.5, yEdge);
    if (r > maxRadius) maxRadius = r;
  });
  const fitR = n * 0.415;
  const scale = Math.min(
    fitR / maxRadius,
    (n * 0.34) / Math.max(baseSize, totalH * 0.5)
  );
  const fontSize = Math.max(18, Math.round(baseSize * scale));

  ctx.clearRect(0, 0, n, n);
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.font = `900 ${fontSize}px ${fontFamily}`;
  // Slight bold stroke keeps thin stems substantial enough to grow lush mold.
  ctx.lineWidth = Math.max(1.5, fontSize * 0.045);

  const stepY = fontSize * lineSpacing;
  lines.forEach((line, idx) => {
    const cy = n * 0.5 + (idx - (lines.length - 1) * 0.5) * stepY;
    ctx.strokeText(line, n * 0.5, cy);
    ctx.fillText(line, n * 0.5, cy);
  });

  const { data } = ctx.getImageData(0, 0, n, n);
  const mask = new Uint8Array(n * n);
  // Flip Y because canvas row 0 is top (+Y), while dish UV row 0 is bottom (v = 0).
  for (let y = 0; y < n; y += 1) {
    const srcRow = (n - 1 - y) * n;
    const dstRow = y * n;
    for (let x = 0; x < n; x += 1) {
      if (data[(srcRow + x) * 4 + 3] >= 110) mask[dstRow + x] = 1;
    }
  }
  return mask;
}

function rasterizeStrokeFont(lines, n) {
  const upperLines = lines.map((line) => line.toUpperCase());
  const charAdvance = 1.24;
  const lineStep = 1.38;
  const widths = upperLines.map((line) =>
    Math.max(1, line.length * charAdvance - 0.24)
  );
  let maxRadius = 1;
  upperLines.forEach((_, idx) => {
    const cy = (idx - (upperLines.length - 1) * 0.5) * lineStep;
    const yEdge = Math.max(Math.abs(cy - 0.56), Math.abs(cy + 0.56));
    const r = Math.hypot(widths[idx] * 0.5 + 0.14, yEdge);
    if (r > maxRadius) maxRadius = r;
  });

  const unitPx = Math.min((n * 0.415) / maxRadius, n * 0.32);
  const strokeR = Math.max(2.2, unitPx * 0.115);
  const mask = new Uint8Array(n * n);

  upperLines.forEach((line, lineIdx) => {
    const lineW = widths[lineIdx];
    const startX = n * 0.5 - lineW * 0.5 * unitPx;
    // Dish UV row 0 is bottom (v = 0); top lines sit at higher y indices.
    const lineCenterY =
      n * 0.5 - (lineIdx - (upperLines.length - 1) * 0.5) * lineStep * unitPx;
    const topY = lineCenterY + 0.5 * unitPx;

    for (let c = 0; c < line.length; c += 1) {
      const ch = line[c];
      const strokes = GLYPHS[ch];
      if (strokes) {
        const ox = startX + c * charAdvance * unitPx;
        strokes.forEach((pts) => {
          for (let i = 0; i + 1 < pts.length; i += 1) {
            const [ax, ay] = pts[i];
            const [bx, by] = pts[i + 1];
            drawCapsule(
              mask,
              n,
              ox + ax * unitPx,
              topY - ay * unitPx,
              ox + bx * unitPx,
              topY - by * unitPx,
              strokeR
            );
          }
        });
      }
    }
  });
  return mask;
}

export function rasterizeMessage(message, n) {
  const lines = splitMessageLines(message);
  const mask = rasterizeCanvas(lines, n) ?? rasterizeStrokeFont(lines, n);
  return {
    lines,
    mask,
    sdf: signedDistanceField(mask, n),
  };
}
