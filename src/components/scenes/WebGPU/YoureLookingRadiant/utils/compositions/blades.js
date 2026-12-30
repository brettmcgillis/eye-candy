import { TAU, hash } from './context';

export function sawtoothFence(s, x) {
  const lx = -x.halfW * 0.97;
  const ly = 0.12 + 0.05 * Math.sin(x.t * 0.3);
  s.disc(lx, ly, 0.011, { emit: x.ink(2, 140) });

  const blades = Math.round(21 * x.density);
  const length = 0.042 * x.scale;
  for (let i = 0; i < blades; i += 1) {
    const f = i / (blades - 1);
    const by = -0.62 + f * 1.24;
    const bx = -x.halfW * 0.5 + 0.06 * Math.sin(f * 3 + 0.4);
    const wave = Math.sin(x.t * 0.5 - f * TAU * (0.25 + 0.5 * x.shape));
    const open = Math.min(1, Math.max(0, 0.6 + 0.7 * wave));
    const angle =
      Math.atan2(by - ly, bx - lx) + 0.05 + 0.75 * (1 - open) ** 1.5;
    const ca = Math.cos(angle);
    const sa = Math.sin(angle);
    s.box(bx, by, length, 0.0045, angle);
    s.box(bx - ca * length, by - sa * length, 0.006, 0.0062, angle, {
      emit: x.ink(0, 1.6),
    });
  }

  const far = Math.round(16 * x.density);
  for (let i = 0; i < far; i += 1) {
    const by = -0.55 + (i / (far - 1)) * 1.1;
    const tilt = 0.25 + 0.1 * Math.sin(x.t * 0.4 + i);
    s.box(x.halfW * 0.72, by, 0.1 * x.scale, 0.008, Math.PI - tilt);
  }
}

export function neonVortex(s, x) {
  const slats = Math.round(24 * x.density);
  const radius = 0.3 * x.scale;
  const twist = 0.35 + 0.5 * x.shape;
  for (let i = 0; i < slats; i += 1) {
    const phi = (i / slats) * TAU + x.t * 0.12;
    const r = radius * (1 + 0.06 * Math.sin(phi * 3 + x.t));
    s.box(
      r * Math.cos(phi),
      r * Math.sin(phi) + 0.02,
      0.055 * x.scale,
      0.009,
      phi + twist
    );
  }

  [-0.07, -0.035, 0.035, 0.07].forEach((dx, k) => {
    const pulse = 0.75 + 0.25 * Math.sin(x.t * 2.1 + k);
    s.box(dx * x.scale, -0.16, 0.004, 0.06, (k < 2 ? 1 : -1) * 0.12, {
      emit: x.ink(0, 16 * pulse),
    });
  });

  s.disc(x.edgeX(-1, 0.09), 0.42, 0.09, { emit: x.ink(1, 6) });
  s.disc(x.edgeX(1, 0.08), -0.1, 0.08, { emit: x.ink(2, 6) });
}

export function clockwork(s, x) {
  const steps = Math.round(50 * x.density);
  const turn = 0.22 + 0.1 * x.shape;
  for (let k = 0; k < steps; k += 1) {
    const theta = k * turn + x.t * 0.05;
    const r = (0.06 + 0.0075 * k) * x.scale;
    s.box(
      0.12 + r * Math.cos(theta),
      -0.02 + r * Math.sin(theta),
      0.03,
      0.003,
      theta
    );
    s.arc(0.12, -0.02, r + 0.03, 0.0035, theta, turn * 0.22);
  }

  s.box(0.1, -0.06, 0.08, 0.09, 0.35 + 0.1 * Math.sin(x.t * 0.2));

  const px = -0.28;
  const py = -0.12;
  const hand = 0.27 * x.scale;
  const a = Math.PI / 2 + 0.6 * Math.sin(x.t * 0.35);
  s.segment(px, py, px + hand * Math.cos(a), py + hand * Math.sin(a), 0.004);
  s.disc(px, py, 0.016);
  s.disc(
    px + (hand + 0.012) * Math.cos(a),
    py + (hand + 0.012) * Math.sin(a),
    0.008,
    {
      emit: x.ink(1, 45),
    }
  );

  s.disc(x.halfW * 0.8, 0.36, 0.008, { emit: x.white(40) });
  s.disc(x.edgeX(-1, 0.2), 0.3, 0.2, { emit: x.ink(3, 3) });
  s.box(0, x.edgeY(1, 0.05), x.halfW, 0.05, 0, { emit: x.ink(0, 1.5) });
}

export function blast(s, x) {
  const pieces = Math.round(110 * x.density);
  for (let k = 0; k < pieces; k += 1) {
    const theta = hash(k) * TAU;
    const life = (x.t * (0.06 + 0.06 * hash(k + 3)) + hash(k + 11)) % 1;
    const r = 0.06 + life * 0.85;
    const size = (0.012 + 0.05 * life * life) * x.scale;
    const spin = theta + x.t * (hash(k + 5) - 0.5) * 2;
    s.box(
      r * Math.cos(theta),
      r * Math.sin(theta),
      size * (1.2 + hash(k + 9) * (1 + x.shape)),
      size * 0.45,
      spin
    );
  }

  const glow = 0.8 + 0.2 * Math.sin(x.t * 1.7);
  s.box(0.02, 0, 0.007, 0.06, 0.45, { emit: x.ink(2, 45 * glow) });
  s.disc(0, 0, 0.02, { emit: x.ink(0, 25 * glow) });
  s.disc(x.edgeX(-1, 0.1), -0.45, 0.1, { emit: x.ink(1, 3) });
}
