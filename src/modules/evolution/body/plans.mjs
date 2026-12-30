import { capsule, ellipsoid, smoothUnion } from './shapes.mjs';

function legs(count, spreadX, spreadZ, hipY, footY, radius, splay) {
  const parts = [];
  for (let i = 0; i < count; i += 1) {
    const side = i % 2 === 0 ? -1 : 1;
    const row = Math.floor(i / 2);
    const rows = Math.ceil(count / 2);
    const z = rows === 1 ? 0 : (row / (rows - 1) - 0.5) * 2 * spreadZ;
    const hip = [side * spreadX, hipY, z];
    const foot = [side * spreadX * (1 + splay), footY, z * (1 + splay * 0.5)];
    parts.push(capsule(hip, foot, radius));
  }
  return parts;
}

const PLANS = {
  blob: (g) => ({
    parts: [
      ellipsoid(
        0,
        g.height * 0.5,
        0,
        g.width * 0.5,
        g.height * 0.5,
        g.length * 0.5
      ),
    ],
    blend: 0.1,
  }),
  biped: (g) => {
    const bodyH = g.height * 0.62;
    const legH = g.height - bodyH;
    return {
      parts: [
        ellipsoid(
          0,
          legH + bodyH * 0.5,
          0,
          g.width * 0.5,
          bodyH * 0.5,
          g.length * 0.4
        ),
        ...legs(
          2,
          g.width * 0.24,
          0,
          legH + bodyH * 0.2,
          g.legThickness,
          g.legThickness,
          g.splay
        ),
      ],
      blend: 0.15,
    };
  },
  quadruped: (g) => {
    const legH = g.height * g.legLength;
    const bodyH = g.height - legH;
    return {
      parts: [
        ellipsoid(
          0,
          legH + bodyH * 0.5,
          0,
          g.width * 0.5,
          bodyH * 0.5,
          g.length * 0.5
        ),
        ...legs(
          4,
          g.width * 0.32,
          g.length * 0.32,
          legH + bodyH * 0.3,
          g.legThickness,
          g.legThickness,
          g.splay
        ),
      ],
      blend: 0.15,
    };
  },
  hexapod: (g) => {
    const legH = g.height * g.legLength;
    const bodyH = g.height - legH;
    return {
      parts: [
        ellipsoid(
          0,
          legH + bodyH * 0.5,
          0,
          g.width * 0.45,
          bodyH * 0.5,
          g.length * 0.5
        ),
        ...legs(
          6,
          g.width * 0.34,
          g.length * 0.36,
          legH + bodyH * 0.3,
          g.legThickness,
          g.legThickness,
          g.splay
        ),
      ],
      blend: 0.12,
    };
  },
  worm: (g) => {
    const count = Math.max(2, Math.round(g.segments));
    const r = Math.min(g.width, g.height) * 0.5;
    const parts = [];
    for (let i = 0; i < count; i += 1) {
      const z = (i / (count - 1) - 0.5) * g.length;
      parts.push(ellipsoid(0, r, z, r, r, (g.length / count) * 0.7));
    }
    return { parts, blend: 0.2 };
  },
  tripod: (g) => {
    const legH = g.height * g.legLength;
    const bodyH = g.height - legH;
    const parts = [
      ellipsoid(
        0,
        legH + bodyH * 0.5,
        0,
        g.width * 0.42,
        bodyH * 0.5,
        g.width * 0.42
      ),
    ];
    for (let i = 0; i < 3; i += 1) {
      const angle = (i / 3) * Math.PI * 2;
      const dx = Math.sin(angle);
      const dz = Math.cos(angle);
      const reach = g.width * 0.5 * (1 + g.splay);
      parts.push(
        capsule(
          [dx * g.width * 0.2, legH + bodyH * 0.3, dz * g.width * 0.2],
          [dx * reach, g.legThickness, dz * reach],
          g.legThickness
        )
      );
    }
    return { parts, blend: 0.12 };
  },
};

export const PLAN_NAMES = Object.keys(PLANS);

export function planShape(genome) {
  const plan = PLANS[genome.plan] ?? PLANS.blob;
  const scaled = {
    ...genome,
    width: genome.width * genome.size,
    height: genome.height * genome.size,
    length: genome.length * genome.size,
    legThickness: genome.legThickness * genome.size,
  };
  const { parts, blend } = plan(scaled);
  const sdf = smoothUnion(parts, blend * genome.size);
  const reach =
    Math.max(scaled.width, scaled.length) * (1 + genome.splay) +
    scaled.legThickness;
  const bounds = [
    [-reach, -0.05, -reach],
    [reach, scaled.height + 0.2, reach],
  ];
  return { sdf, bounds };
}
