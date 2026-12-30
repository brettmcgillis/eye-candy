import { TAU } from './context';

function gear(s, x, cx, cy, colour, dir) {
  const k = x.scale;
  s.disc(cx, cy, 0.03 * k, { emit: x.ink(colour, 12) });

  const dots = 8;
  for (let i = 0; i < dots; i += 1) {
    const a = (i / dots) * TAU - x.t * 0.4 * dir;
    s.disc(
      cx + 0.048 * k * Math.cos(a),
      cy + 0.048 * k * Math.sin(a),
      0.006 * k
    );
  }

  const open = 0.45 + 0.3 * x.shape;
  const inner = 8;
  for (let i = 0; i < inner; i += 1) {
    const a = (i / inner) * TAU + x.t * 0.6 * dir;
    s.arc(cx, cy, 0.075 * k, 0.006 * k, a, (Math.PI / inner) * (1 - open));
  }

  const outer = 8;
  for (let i = 0; i < outer; i += 1) {
    const a = ((i + 0.5) / outer) * TAU - x.t * 0.35 * dir;
    s.arc(cx, cy, 0.125 * k, 0.016 * k, a, (Math.PI / outer) * (1.2 - open));
  }
}

export function gearLights(s, x) {
  gear(s, x, -0.22 * x.aspect, 0.08, 2, 1);
  gear(s, x, 0.2 * x.aspect, -0.1, 1, -1);
}

function heartPoint(u, k) {
  const sx = 16 * Math.sin(u) ** 3;
  const sy =
    13 * Math.cos(u) -
    5 * Math.cos(2 * u) -
    2 * Math.cos(3 * u) -
    Math.cos(4 * u);
  return [sx * k, sy * k + 0.03];
}

export function neonHeart(s, x) {
  const beat = 1 + 0.035 * Math.sin(x.t * 2.4) ** 8;
  const k = 0.024 * x.scale * beat;
  const bars = Math.round(54 * x.density);

  for (let i = 0; i < bars; i += 1) {
    const u = (i / bars) * TAU;
    const [px, py] = heartPoint(u, k);
    const [qx, qy] = heartPoint(u + 0.01, k);
    const along = Math.atan2(qy - py, qx - px);
    const f = 0.5 - 0.5 * Math.cos(u);
    const flicker = 0.85 + 0.15 * Math.sin(x.t * 5 + i * 1.3);
    s.box(px, py, 0.045 * x.scale, 0.006, along + 0.5 + 0.4 * x.shape, {
      emit: x.mixInk(2, 0, f, 9 * flicker),
    });
  }

  const inner = 9;
  for (let i = 0; i < inner; i += 1) {
    const f = i / (inner - 1) - 0.5;
    const sway = 0.15 * Math.sin(x.t * 0.8 + i * 0.5);
    s.box(
      f * 0.36 * x.scale,
      0.06 - f * f * 0.25 + f * 0.08,
      0.004,
      0.035,
      f * 0.6 + sway
    );
  }
}

export function ribbons(s, x) {
  const rows = Math.max(2, Math.round(5 * x.density));
  const amp = 0.05 * x.scale;
  const spacing = 0.03;
  const dashes = Math.ceil((2 * x.reach) / spacing);

  for (let r = 0; r <= rows; r += 1) {
    const base = -0.55 + (r / rows) * 1.1;
    for (let d = 0; d < dashes; d += 1) {
      const px = -x.reach + d * spacing;
      const phase = px * 6 + x.t * 0.6 + r * 0.7;
      const py = base + amp * Math.sin(phase);
      const slope = Math.atan(amp * 6 * Math.cos(phase));
      s.box(px, py, 0.008, 0.0025, slope);
      s.box(px + 0.006, py + 0.007, 0.0025, 0.008, slope);
    }

    const mid = base + 0.55 / rows;
    const colour = r % 4;
    for (let d = 0; r < rows && d < dashes; d += 2) {
      const px = -x.reach + (d + 0.5) * spacing;
      const phase = px * 6 + x.t * 0.6 + r * 0.7 + 0.35;
      const py = mid + amp * Math.sin(phase);
      s.box(
        px,
        py,
        spacing * 0.4,
        0.0015,
        Math.atan(amp * 6 * Math.cos(phase)),
        {
          emit: x.ink(colour, 6),
        }
      );
    }
  }

  s.box(0, 0.5 + 0.08, x.reach, 0.04, 0, { emit: x.ink(3, 4) });
  s.box(0, -0.5 - 0.08, x.reach, 0.04, 0, { emit: x.ink(0, 4) });
}
