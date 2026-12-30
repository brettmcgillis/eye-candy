export default function ratRoutes({ leftX, rightX, dumpsterZ }) {
  const l = leftX + 0.2;
  const peek = [rightX - 0.58, -0.06];
  return [
    {
      name: 'rightWall',
      start: 0,
      stops: [{ at: peek, pause: 4, face: -Math.PI / 2 }, 0.55, 0.8],
      pauseTime: 2.2,
      points: [
        [rightX - 0.3, 5.6],
        [rightX - 0.12, 2.6],
        [rightX - 0.12, 0.8],
        [rightX - 0.12, 0.25],
        peek,
        [rightX - 0.17, -0.34],
        [rightX - 0.12, -0.55],
        [rightX - 0.12, -1],
        [rightX - 0.2, -1.5],
        [rightX - 0.75, dumpsterZ + 0.1],
        [rightX - 0.7, dumpsterZ - 0.9],
        [rightX - 0.22, dumpsterZ - 2.8],
        [rightX - 1.1, dumpsterZ - 4],
        [rightX - 1.9, dumpsterZ - 1.6],
        [rightX - 1.6, 1.8],
        [rightX - 0.6, 4.6],
      ],
    },
    {
      name: 'leftWall',
      start: 0.4,
      open: true,
      stops: [0.001, 0.2, 0.5, 0.7, 0.999],
      pauseTime: 1.6,
      points: [
        [l, 1.75],
        [l, -0.4],
        [l, -2.6],
        [leftX + 1.05, -4.8],
        [l, -6.6],
        [leftX + 0.8, -7.7],
      ],
    },
    {
      name: 'crossing',
      start: 0.7,
      stops: [0.05, 0.45],
      pauseTime: 1.2,
      points: [
        [leftX + 1.3, -2.7],
        [0, -2.9],
        [rightX - 1.7, dumpsterZ + 0.2],
        [rightX - 0.8, dumpsterZ - 1.2],
        [1.2, -4],
        [-1.6, -3.7],
      ],
    },
    {
      name: 'gate',
      start: 0.1,
      stops: [0.15, 0.5, 0.8],
      pauseTime: 3,
      walk: true,
      points: [
        [rightX - 2.4, -7.4],
        [rightX - 1.2, -8.1],
        [rightX - 0.5, -7.2],
        [rightX - 1.4, -6.4],
      ],
    },
  ];
}
