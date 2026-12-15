import * as THREE from 'three';

const SIGHT = 1.1;
const WIDE_BERTH = 1.6;

// Circles that cover a rat nose to tail tip: how far ahead of its middle, and
// how wide, as multiples of its size.
export const BODY = [
  [0.8, 0.36],
  [0.25, 0.46],
  [-0.35, 0.48],
  [-0.95, 0.3],
  [-1.45, 0.26],
  [-1.95, 0.2],
];
const TAIL_FROM = 3;
const LENGTH = 2.2;

const apart = (a, b, gap) =>
  Math.abs(a.x - b.x) > gap || Math.abs(a.z - b.z) > gap;

export function placeCircles(rat) {
  const cos = Math.cos(rat.heading);
  const sin = Math.sin(rat.heading);
  BODY.forEach(([ahead], i) => {
    const circle = rat.circles[i];
    circle.x = rat.x + cos * ahead * rat.size;
    circle.z = rat.z + sin * ahead * rat.size;
  });
}

function partPair(first, second) {
  const a = first;
  const b = second;
  if (apart(a, b, (a.size + b.size) * LENGTH)) return;
  let deepest = 0;
  let nx = 0;
  let nz = 0;
  a.circles.forEach((one, i) => {
    b.circles.forEach((two, j) => {
      if (i >= TAIL_FROM && j >= TAIL_FROM) return;
      const reach = BODY[i][1] * a.size + BODY[j][1] * b.size;
      const dx = two.x - one.x;
      const dz = two.z - one.z;
      const gap = Math.hypot(dx, dz);
      if (reach - gap <= deepest) return;
      deepest = reach - gap;
      nx = gap > 1e-4 ? dx / gap : 1;
      nz = gap > 1e-4 ? dz / gap : 0;
    });
  });
  if (!deepest) return;
  const half = deepest / 2 + 0.0005;
  a.x -= nx * half;
  a.z -= nz * half;
  b.x += nx * half;
  b.z += nz * half;
  placeCircles(a);
  placeCircles(b);
}

// Pushes every pair of rats that overlap apart until none does.
export function partAll(rats) {
  for (let pass = 0; pass < 6; pass += 1) {
    for (let i = 0; i < rats.length; i += 1) {
      for (let j = i + 1; j < rats.length; j += 1) {
        if (rats[i].out && rats[j].out) partPair(rats[i], rats[j]);
      }
    }
  }
}

// How hard to turn away from whoever is ahead, and how much of the way is
// clear: 1 for an open floor, 0 for someone right in front.
export function lookOut(rat, rats) {
  const cos = Math.cos(rat.heading);
  const sin = Math.sin(rat.heading);
  let turn = 0;
  let clear = 1;
  rats.forEach((other) => {
    if (other === rat || !other.out) return;
    if (apart(rat, other, SIGHT + (rat.size + other.size) * LENGTH)) return;
    const berth = (rat.size + other.size) * 0.5 * WIDE_BERTH;
    other.circles.forEach((circle) => {
      const dx = circle.x - rat.x;
      const dz = circle.z - rat.z;
      const ahead = dx * cos + dz * sin;
      const side = dz * cos - dx * sin;
      if (ahead <= 0 || ahead > SIGHT || Math.abs(side) > berth) return;
      const near = 1 - ahead / SIGHT;
      const push = near * (1 - Math.abs(side) / berth);
      turn -= (side >= 0 ? 1 : -1) * push;
      clear = Math.min(
        clear,
        THREE.MathUtils.clamp((ahead - rat.size * 1.4) / 0.4, 0.12, 1)
      );
    });
  });
  return { clear, turn: THREE.MathUtils.clamp(turn * 2.2, -1.3, 1.3) };
}
