import { HOLE_CENTER } from '../../data/script';
import shelfSpots from '../../data/shelfSpots.json';

const FLIGHT_SECONDS = 1.5;
const RATTLE_SECONDS = 0.35;
const TURN = Math.PI * 2;

const clamp01 = (value) => Math.min(Math.max(value, 0), 1);
const smooth = (t) => t * t * (3 - 2 * t);

// Where body `index` of `count` waits on a shelf, relative to the hole, or
// null when the shelves have run out and it is already in orbit.
export function getShelf(index, count) {
  if (index >= shelfSpots.length) return null;
  const [x, y, z] = shelfSpots[index];
  const dx = x - HOLE_CENTER[0];
  const dz = z - HOLE_CENTER[2];
  return {
    angle: Math.atan2(dz, dx),
    height: y - HOLE_CENTER[1],
    order: index / Math.max(Math.min(count, shelfSpots.length) - 1, 1),
    radius: Math.hypot(dx, dz),
  };
}

// Seconds since a body was pulled off its shelf; negative while it waits.
export const getPullAge = ({ from, over }, shelf, seconds) =>
  seconds - from - over * shelf.order;

// Carries `orbit` (angle, height, radius around the hole) back along the path
// from the shelf: up off it first, then round and in. The spiral keeps bodies
// from being dragged straight through the hole to the far side of the ring.
export function bendFromShelf(orbit, shelf, footing, speed, age) {
  const out = orbit;
  const t = clamp01(age / FLIGHT_SECONDS);
  if (t >= 1) return;
  const left = 1 - smooth(t * t);
  const lifted = 1 - (1 - t) ** 2;
  const start = out.angle - speed * Math.max(age, 0);
  const behind = start - shelf.angle;
  const turn = behind - TURN * Math.round(behind / TURN);
  const rattle =
    age < 0 && age > -RATTLE_SECONDS
      ? Math.sin(age * 90) * 0.012 * (1 + age / RATTLE_SECONDS)
      : 0;
  out.angle -= (turn + speed * Math.max(age, 0)) * left;
  out.radius += (shelf.radius + rattle - out.radius) * left;
  out.height += (shelf.height + footing - out.height) * (1 - lifted);
}
