import { TAU, hash } from './context';

export function pegBoard(s, x) {
  const step = 0.17 * x.scale;
  const peg = 0.03 * x.scale;
  const rows = Math.ceil(x.reach / step);
  for (let i = -rows; i <= rows; i += 1) {
    for (let j = -rows; j <= rows; j += 1) {
      const offset = j % 2 === 0 ? 0 : step / 2;
      s.disc(i * step + offset, j * step * 0.9, peg);
    }
  }

  const sparks = Math.round(46 * x.density);
  for (let k = 0; k < sparks; k += 1) {
    const bx = (hash(k) - 0.5) * 2 * x.halfW;
    const by = hash(k + 91) - 0.5;
    const drift = 0.03 + 0.05 * x.shape;
    const px = bx + drift * Math.sin(x.t * (0.4 + hash(k + 7)) + k);
    const py = by + drift * Math.cos(x.t * (0.3 + hash(k + 3)) + k * 1.7);
    const flicker = 0.7 + 0.3 * Math.sin(x.t * 3 + k * 2.3);
    s.disc(px, py, 0.005, { emit: x.ink(k % 3 === 0 ? 0 : 2, 30 * flicker) });
  }

  s.disc(x.edgeX(-1, 0.06), 0.48, 0.06, { emit: x.ink(0, 22) });
}

export function orbLattice(s, x) {
  const step = 0.135 * x.scale;
  const orb = 0.03 * x.scale;
  const tilt = 0.32;
  const ct = Math.cos(tilt);
  const st = Math.sin(tilt);
  const rows = Math.ceil((x.reach * 1.5) / step);
  const opening = Math.PI * (0.55 + 0.3 * x.shape);

  for (let i = -rows; i <= rows; i += 1) {
    for (let j = -rows; j <= rows; j += 1) {
      const gx = i * step;
      const gy = j * step;
      const px = gx * ct - gy * st;
      const py = gx * st + gy * ct;
      const inside = Math.abs(px) <= x.reach && Math.abs(py) <= x.reach;
      if (inside) {
        const n = (((i * 7 + j * 13) % 1024) + 1024) % 1024;
        const colour = (i + 2 * j + 64) % 3;
        s.disc(px, py, orb, { emit: x.ink(colour, 9 + 4 * hash(n)) });

        const spin = (hash(n + 5) < 0.5 ? -1 : 1) * (0.5 + hash(n + 9));
        s.arc(
          px,
          py,
          orb * 1.45,
          orb * 0.28,
          hash(n) * TAU + x.t * spin,
          opening
        );
      }
    }
  }
}

export function louvres(s, x) {
  const n = Math.max(3, Math.round(9 * x.density));
  const half = 0.42 * x.scale;
  const step = (2 * half) / n;
  const dash = step * 0.22;

  for (let i = 0; i <= n; i += 1) {
    const a = -half + i * step;
    s.box(a, half, dash * 0.6, 0.003);
    s.box(a, -half, dash * 0.6, 0.003);
  }

  for (let i = 0; i < n; i += 1) {
    for (let j = 0; j < n; j += 1) {
      const cx = -half + (i + 0.5) * step;
      const cy = -half + (j + 0.5) * step;
      const wave = Math.sin(x.t - (cx + cy) * (4 + 6 * x.shape));
      s.box(cx, cy, dash, 0.0028, (Math.PI / 2) * (0.5 + 0.5 * wave));
    }
  }

  s.disc(-x.halfW * 0.92, 0.05, 0.022, { emit: x.ink(1, 60) });
  s.disc(x.halfW * 0.92, -0.05, 0.022, { emit: x.ink(2, 60) });
}
