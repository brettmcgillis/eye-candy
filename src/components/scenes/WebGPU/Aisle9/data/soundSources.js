// Where things hum, in indoor store metres (the same frame as the shots and
// walk maps). The cooler run's glass doors face the aisle along z = 2.05; the
// compressors sit behind them. The two low cola-branded units on the west
// wall are read as drink fridges.

export const INDOOR_LOOK = 'Interior - Night';

export const COOLERS = [
  { level: 1, position: [-2.5, 1, 2.5] },
  { level: 1, position: [-1.25, 1, 2.5] },
  { level: 1, position: [0, 1, 2.5] },
  { level: 1, position: [1.25, 1, 2.5] },
  { level: 1, position: [2.5, 1, 2.5] },
  { level: 0.4, position: [-6.3, 0.6, 1.6] },
  { level: 0.4, position: [-6.3, 0.6, -1.3] },
];
