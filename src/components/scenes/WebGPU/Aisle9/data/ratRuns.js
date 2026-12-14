// Where the rats run on each outdoor cam: spots on the exterior model's
// ground plan, in metres. Every run starts and ends out of sight, behind
// something or past the edge of the frame.
//
//   pack    how many follow the same line
//   every   seconds from one outing to the next
//   first   seconds into the shot the leader sets off; negative is mid-run
export const LOT_RATS = [
  {
    every: 9,
    first: 1.4,
    pack: 2,
    path: [
      [3.4, -7.4],
      [1.2, -7.75],
      [-1.4, -7.7],
      [-3, -6.8],
      [-5.6, -6.7],
      [-9, -7.4],
      [-16, -7.4],
    ],
  },
  {
    every: 11,
    first: -1.6,
    pack: 3,
    path: [
      [-4.9, -7.5],
      [-4.2, -6.2],
      [-2.2, -4.7],
      [0.6, -3.4],
      [2.6, -1.2],
      [6.5, 0.4],
    ],
  },
  {
    every: 13,
    first: 5.5,
    pack: 1,
    path: [
      [5, -4.2],
      [1.8, -4.6],
      [-2, -5],
      [-7, -5.1],
      [-15.5, -4.6],
    ],
  },
];

export const ALLEY_RATS = [
  {
    every: 11,
    first: -0.8,
    pack: 3,
    path: [
      [1.9, -27.4],
      [0.4, -28.1],
      [-2, -28.9],
      [-5, -28.6],
      [-9.5, -28.4],
    ],
  },
  {
    every: 10,
    first: 0.6,
    pack: 2,
    path: [
      [5.5, -26.6],
      [5.3, -28],
      [3.4, -28.3],
      [1.3, -28.1],
      [-0.5, -27.4],
      [1, -26.5],
    ],
  },
  {
    every: 13,
    first: 2.6,
    pack: 2,
    path: [
      [-9, -27],
      [-5, -26.6],
      [-1.6, -26.6],
      [0, -27.9],
      [2.8, -28.2],
      [5.6, -27.6],
      [5.8, -26.5],
    ],
  },
];

export const STOCK_RATS = [
  {
    every: 11,
    first: -0.5,
    pack: 3,
    path: [
      [-13.2, -25.2],
      [-14.2, -23.6],
      [-13.6, -21.9],
      [-11.9, -21.9],
      [-10, -23.1],
    ],
  },
  {
    every: 12,
    first: 1.6,
    pack: 2,
    path: [
      [-9.8, -23.4],
      [-11.8, -22.3],
      [-13.8, -22.7],
      [-15.2, -23.4],
      [-16.4, -25.4],
    ],
  },
  {
    every: 10,
    first: 3.2,
    pack: 1,
    path: [
      [-9, -23.2],
      [-9.9, -21.7],
      [-11.8, -21.4],
      [-13.3, -20.4],
      [-13.9, -18.9],
      [-13.1, -18],
    ],
  },
  {
    every: 11,
    first: 4.4,
    pack: 2,
    path: [
      [-13.1, -18],
      [-14.4, -19.2],
      [-15.6, -20.6],
      [-16, -22.6],
      [-16.4, -25.4],
    ],
  },
];
