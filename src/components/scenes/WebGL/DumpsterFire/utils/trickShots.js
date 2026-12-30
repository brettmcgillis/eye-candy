export const challenges = [
  {
    name: 'Bankruptcy',
    short: 'Bank',
    par: 2,
    hint: 'Bank off the left wall into the bin.',
    banks: 1,
  },
  {
    name: 'Lid Flip',
    short: 'Lid',
    par: 2,
    hint: 'Hit a lid, then sink the next bag.',
    lid: true,
  },
  {
    name: 'Taking Out the Trash',
    short: 'Sweep',
    par: 2,
    hint: 'Knock all 3 cases off the back edge.',
    sweep: true,
  },
  {
    name: 'Chain Reaction',
    short: 'Chain',
    par: 2,
    hint: 'Knock all 3 bags into the bin in one throw.',
    chain: true,
  },
  {
    name: 'Arsonist',
    short: 'Fire',
    par: 2,
    hint: 'Light the bin from the far left.',
    fire: true,
  },
  {
    name: 'Brick by Brick',
    short: 'Brick',
    par: 2,
    hint: 'Knock the brick into the bin.',
    brick: true,
  },
  {
    name: 'Absolutely Filthy',
    short: 'Filthy',
    par: 2,
    hint: 'Bounce off both walls into the bin.',
    banks: 2,
  },
];

export const radius = 0.23;
export const origin = [0, 2.3, 6];

export const closedAngle = Math.PI / 2;
// Slingshot pull-back aim: pull down for higher arc, pull left/right to launch
// in the opposite horizontal direction.
export function aim(event, rect, press) {
  const scale = Math.min(rect.width, rect.height);
  const dx = (press.x - event.clientX) / scale;
  const dy = (event.clientY - press.y) / scale;
  const vx = Math.max(-12, Math.min(12, dx * (11 + 32 * dx * dx)));
  const vy = Math.max(1.5, Math.min(11.5, 3.4 + 9.5 * dy));
  return {
    x: vx,
    y: vy,
    z: -6.67,
  };
}
