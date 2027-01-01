// Pre-sculpted starter bone architectures for Ossuary presets.
// Stacked raised tiers build genuine Sedlec-Ossuary-style terraced bone mounds
// directly on the brushed stainless-steel tray.

function arcPoints(cx, cz, rx, rz, a0, a1, steps) {
  const pts = [];
  for (let i = 0; i <= steps; i += 1) {
    const a = a0 + ((a1 - a0) * i) / steps;
    pts.push([cx + Math.cos(a) * rx, cz + Math.sin(a) * rz]);
  }
  return pts;
}

export const SCULPT_SEEDS = {
  'Bone Reliquary': [
    // Broad stepped ossuary base packed solid with femurs, tibias, pelvises & skulls.
    {
      id: 'br_base',
      tool: 'draw',
      brush: 'marrow',
      radius: 1.15,
      mirror: false,
      seed: 101,
      points: [
        [-1.05, 0.05],
        [0.0, -0.04],
        [1.05, 0.05],
      ],
    },
    // Second elevated architectural tier.
    {
      id: 'br_tier2',
      tool: 'raise',
      brush: 'marrow',
      radius: 0.85,
      mirror: false,
      seed: 102,
      points: [
        [-0.72, -0.02],
        [0.0, -0.08],
        [0.72, -0.02],
      ],
    },
    // Third central peak crowning with stacked skulls & ribs.
    {
      id: 'br_tier3',
      tool: 'raise',
      brush: 'marrow',
      radius: 0.52,
      mirror: false,
      seed: 103,
      points: [
        [-0.22, -0.06],
        [0.22, -0.06],
      ],
    },
    // Symmetric articulated vertebral spines wrapping the rear flank.
    {
      id: 'br_spine',
      tool: 'draw',
      brush: 'spine',
      radius: 0.52,
      mirror: true,
      seed: 104,
      points: [
        [0.25, -0.95],
        [1.15, -0.78],
        [1.75, -0.15],
        [1.45, 0.58],
      ],
    },
    // Tight molar dental cornice along the front stepped rim.
    {
      id: 'br_teeth',
      tool: 'draw',
      brush: 'dentition',
      radius: 0.44,
      mirror: true,
      seed: 105,
      points: [
        [0.12, 0.88],
        [0.88, 0.92],
        [1.45, 0.58],
      ],
    },
  ],

  'Jawline Crown': [
    // Stepped circular ossuary ring lined with real curved tooth rows & mandibles.
    {
      id: 'jc_ring',
      tool: 'draw',
      brush: 'dentition',
      radius: 0.62,
      mirror: false,
      seed: 201,
      points: arcPoints(0, 0, 1.48, 1.05, 0, Math.PI * 2, 26),
    },
    {
      id: 'jc_raise',
      tool: 'raise',
      brush: 'dentition',
      radius: 0.48,
      mirror: false,
      seed: 202,
      points: arcPoints(0, 0, 1.42, 1.0, Math.PI * 1.05, Math.PI * 1.95, 14),
    },
    {
      id: 'jc_cut',
      tool: 'erase',
      brush: 'dentition',
      radius: 0.56,
      mirror: false,
      seed: 203,
      points: [[0, 0.04]],
    },
    // Skeletal hands gripping opposite flanks of the dental crown.
    {
      id: 'jc_hands',
      tool: 'draw',
      brush: 'phalanges',
      radius: 0.52,
      mirror: true,
      seed: 204,
      points: [
        [1.52, -0.28],
        [1.76, 0.14],
        [1.52, 0.52],
      ],
    },
  ],

  'Catacomb Mound': [
    // Dense asymmetric Sedlec pyramid of stacked femurs, skulls, & skeletal hands.
    {
      id: 'cm_base',
      tool: 'draw',
      brush: 'marrow',
      radius: 0.96,
      mirror: false,
      seed: 301,
      points: [
        [-1.85, 0.25],
        [-0.75, -0.18],
        [0.35, 0.12],
        [1.35, -0.16],
        [2.1, 0.28],
      ],
    },
    {
      id: 'cm_raise1',
      tool: 'raise',
      brush: 'marrow',
      radius: 0.72,
      mirror: false,
      seed: 302,
      points: [
        [-1.15, 0.05],
        [-0.2, -0.06],
        [0.85, -0.02],
      ],
    },
    {
      id: 'cm_raise2',
      tool: 'raise',
      brush: 'marrow',
      radius: 0.48,
      mirror: false,
      seed: 303,
      points: [
        [-0.45, -0.06],
        [0.25, -0.02],
      ],
    },
    {
      id: 'cm_hands',
      tool: 'draw',
      brush: 'phalanges',
      radius: 0.54,
      mirror: false,
      seed: 304,
      points: [
        [1.15, 0.78],
        [1.75, 0.62],
      ],
    },
  ],

  'Serpent Spine': [
    // Winding multi-layered vertebral spine & ribcage across the steel tray.
    {
      id: 'ss_main',
      tool: 'draw',
      brush: 'spine',
      radius: 0.56,
      mirror: false,
      seed: 401,
      points: [
        [-2.55, 0.58],
        [-1.65, -0.62],
        [-0.5, -0.82],
        [0.48, 0.14],
        [1.45, 0.84],
        [2.45, 0.08],
      ],
    },
    {
      id: 'ss_raise',
      tool: 'raise',
      brush: 'spine',
      radius: 0.44,
      mirror: false,
      seed: 402,
      points: [
        [-1.55, -0.58],
        [-0.45, -0.72],
        [0.48, 0.14],
        [1.35, 0.72],
      ],
    },
    {
      id: 'ss_head',
      tool: 'draw',
      brush: 'marrow',
      radius: 0.72,
      mirror: false,
      seed: 403,
      points: [
        [2.05, -0.14],
        [2.52, 0.05],
      ],
    },
  ],

  'Clean Tray': [],
};

export function cloneStrokes(list) {
  return (list ?? []).map((s) => ({
    ...s,
    points: s.points.map(([x, z]) => [x, z]),
  }));
}
