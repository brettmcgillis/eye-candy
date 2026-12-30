import { mulberry32 } from '@utils/noise2d';

import { TAU, hash } from './context';

function drifting(s, x, count, { radius, spread, speed }) {
  for (let k = 0; k < count; k += 1) {
    const r = radius * (0.35 + 1.3 * hash(k + 17) ** 2) * x.scale;
    const px = (hash(k) - 0.5) * 2 * spread * x.halfW;
    const py = (hash(k + 40) - 0.5) * 2 * spread * 0.5;
    const w = speed * (0.4 + hash(k + 5));
    s.disc(
      px + 0.06 * Math.sin(x.t * w + k),
      py + 0.05 * Math.cos(x.t * w * 0.8 + k * 1.3),
      r
    );
  }
}

const TREE_PERIOD = 6;

function branch(s, x, rand, at, angle, len, depth, reveal, glow) {
  if (depth > 6 || len < 0.012) return;
  const shown = Math.min(1, Math.max(0, reveal * 7 - depth));
  if (shown <= 0) return;
  const ex = at[0] + Math.cos(angle) * len * shown;
  const ey = at[1] + Math.sin(angle) * len * shown;
  s.segment(at[0], at[1], ex, ey, 0.003 * (1 + (6 - depth) * 0.2), {
    emit: x.ink(1, glow * (1.4 - depth * 0.12)),
  });
  const forks = rand() < 0.35 + 0.3 * x.shape ? 2 : 1;
  for (let f = 0; f < forks; f += 1) {
    const fork = forks === 2 ? 0.45 * (f ? 1 : -1) : 0;
    const turn = (rand() - 0.5) * 1.3 + fork;
    branch(
      s,
      x,
      rand,
      [ex, ey],
      angle + turn,
      len * (0.62 + rand() * 0.25),
      depth + 1,
      reveal,
      glow
    );
  }
}

export function lightningTree(s, x) {
  drifting(s, x, Math.round(60 * x.density), {
    radius: 0.016,
    spread: 1.15,
    speed: 0.15,
  });

  const epoch = Math.floor(x.t / TREE_PERIOD);
  const into = (x.t % TREE_PERIOD) / TREE_PERIOD;
  const reveal = Math.min(1, into * 2.5);
  const fade = into < 0.7 ? 1 : 1 - (into - 0.7) / 0.3;
  const flash = 1 + 2.5 * Math.max(0, 1 - into * 8);
  const rand = mulberry32(x.c.seed * 31 + epoch);
  const roots = 3;
  for (let r = 0; r < roots; r += 1) {
    const at = [(rand() - 0.5) * x.aspect * 0.7, (rand() - 0.5) * 0.6];
    branch(
      s,
      x,
      rand,
      at,
      rand() * TAU,
      0.16 * x.scale,
      0,
      reveal,
      1.8 * fade * flash
    );
  }

  s.disc(x.halfW * 0.85, 0.42, 0.012, { emit: x.ink(3, 40) });
  s.disc(x.edgeX(-1, 0.15), -0.3, 0.15, { emit: x.white(0.6) });
}

export function twoSkies(s, x) {
  s.disc(x.edgeX(-1, 0.2), 0.5, 0.2, { emit: x.ink(2, 4) });
  s.disc(x.edgeX(1, 0.22), -0.12, 0.22, { emit: x.ink(1, 4) });
  drifting(s, x, Math.round(26 * x.density), {
    radius: 0.024,
    spread: 0.85,
    speed: 0.25,
  });
}

export function smokeSignals(s, x) {
  const n = Math.max(2, Math.round(4 * x.density));
  for (let k = 0; k < n; k += 1) {
    const f = n === 1 ? 0.5 : k / (n - 1);
    const bob = 0.03 * Math.sin(x.t * 0.6 + k * 1.4);
    const cx = (-0.34 + f * 0.5) * x.aspect;
    const cy = -0.32 + f * 0.5 + bob;
    const r = 0.04 * x.scale;
    s.disc(cx, cy, r);
    s.arc(
      cx - r * 0.2,
      cy - r * 0.3,
      r * 1.5,
      0.004,
      -2.3 + 0.3 * x.shape,
      0.9
    );
    const lx = cx - r * 0.8 - 0.02;
    const ly = cy + r * 1.1;
    s.disc(lx, ly, 0.007, { emit: x.ink(k % 2 ? 2 : 0, 35) });
  }

  s.disc(x.halfW * 0.82, 0.38, 0.006, { emit: x.white(40) });
  s.disc(-x.halfW * 0.85, -0.4, 0.012, { emit: x.ink(0, 30) });
}
