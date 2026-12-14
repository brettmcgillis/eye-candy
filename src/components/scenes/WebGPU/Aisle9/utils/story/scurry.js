import * as THREE from 'three';

import { mulberry32 } from '@utils/noise2d';

// A rat pack that shares the floor. Every rat heads along its own run, but
// steers around, waits for and finally is pushed clear of the others, so no
// two ever stand in the same spot. Lengths are in metres.

const STEP = 1 / 60;
const MAX_CATCH_UP = 0.25;
const WARM_UP = 3;

const CRUISE = [2, 2.9];
const DASH = [1.1, 2.8];
const PAUSE = [0.15, 0.7];
const STAGGER = [0.6, 1.1];
const LANE = 0.2;
const ROOM = 1;
const STRIDE = 34;

const LOOK_AHEAD = 0.5;
const TURN_RATE = 8;
const ACCELERATION = 14;
const SIGHT = 1.1;
const WIDE_BERTH = 1.6;

// Circles that cover a rat nose to tail tip: how far ahead of its middle, and
// how wide, as multiples of its size.
const BODY = [
  [0.8, 0.36],
  [0.25, 0.46],
  [-0.35, 0.48],
  [-0.95, 0.3],
  [-1.45, 0.26],
  [-1.95, 0.2],
];
const TAIL_FROM = 3;

const between = ([low, high], random) => low + (high - low) * random();

function createRat(run, curve, follower, size, random) {
  let wait = run.first + WARM_UP;
  for (let i = 0; i < follower; i += 1) wait += between(STAGGER, random);
  return {
    circles: BODY.map(() => ({ x: 0, z: 0 })),
    cruise: between(CRUISE, random),
    curve,
    every: run.every,
    heading: 0,
    lane: follower ? (random() * 2 - 1) * LANE : 0,
    length: curve.getLength(),
    out: false,
    random,
    size: size * (0.85 + random() * 0.3),
    speed: 0,
    stride: 0,
    wait,
    x: 0,
    z: 0,
  };
}

const point = new THREE.Vector3();
const tangent = new THREE.Vector3();

function placeCircles(rat) {
  const cos = Math.cos(rat.heading);
  const sin = Math.sin(rat.heading);
  BODY.forEach(([ahead], i) => {
    const circle = rat.circles[i];
    circle.x = rat.x + cos * ahead * rat.size;
    circle.z = rat.z + sin * ahead * rat.size;
  });
}

function lanePoint(rat, along) {
  const u = Math.min(along / rat.length, 1);
  rat.curve.getPointAt(u, point);
  rat.curve.getTangentAt(u, tangent);
  point.x -= tangent.z * rat.lane;
  point.z += tangent.x * rat.lane;
}

function setOff(entry, rats) {
  const rat = entry;
  lanePoint(rat, 0);
  const crowded = rats.some(
    (other) =>
      other.out &&
      other.circles.some((c) => Math.hypot(c.x - point.x, c.z - point.z) < ROOM)
  );
  if (crowded) return;
  rat.out = true;
  rat.along = 0;
  rat.age = 0;
  rat.x = point.x;
  rat.z = point.z;
  rat.heading = Math.atan2(tangent.z, tangent.x);
  rat.speed = rat.cruise;
  rat.dash = between(DASH, rat.random);
  rat.pause = 0;
  placeCircles(rat);
}

// How hard to turn away from whoever is ahead, and how much of the way is
// clear: 1 for an open floor, 0 for someone right in front.
function lookOut(rat, rats) {
  const cos = Math.cos(rat.heading);
  const sin = Math.sin(rat.heading);
  let turn = 0;
  let clear = 1;
  rats.forEach((other) => {
    if (other === rat || !other.out) return;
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

const wrap = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle));

function scamper(entry, rats) {
  const rat = entry;
  rat.age += STEP;
  lanePoint(rat, rat.along + LOOK_AHEAD);
  const { clear, turn } = lookOut(rat, rats);
  const aim = Math.atan2(point.z - rat.z, point.x - rat.x) + turn;
  let wanted = rat.cruise * clear;
  if (rat.pause > 0) {
    rat.pause -= STEP;
    wanted = 0;
  } else {
    rat.dash -= rat.speed * STEP;
    if (rat.dash <= 0) {
      rat.dash = between(DASH, rat.random);
      rat.pause = between(PAUSE, rat.random);
    }
  }
  rat.speed += THREE.MathUtils.clamp(
    wanted - rat.speed,
    -ACCELERATION * STEP,
    ACCELERATION * STEP
  );
  const moving = Math.min(rat.speed / 0.8, 1);
  rat.heading += THREE.MathUtils.clamp(
    wrap(aim - rat.heading),
    -TURN_RATE * STEP * moving,
    TURN_RATE * STEP * moving
  );
  rat.x += Math.cos(rat.heading) * rat.speed * STEP;
  rat.z += Math.sin(rat.heading) * rat.speed * STEP;
  rat.stride += rat.speed * STEP * STRIDE;

  const u = Math.min(rat.along / rat.length, 1);
  rat.curve.getPointAt(u, point);
  rat.curve.getTangentAt(u, tangent);
  const gained = (rat.x - point.x) * tangent.x + (rat.z - point.z) * tangent.z;
  rat.along += THREE.MathUtils.clamp(gained, 0, 0.2);
  if (rat.along >= rat.length - 0.05) {
    rat.out = false;
    rat.speed = 0;
    rat.wait = Math.max(rat.every - rat.age, 1);
  }
}

function partPair(first, second) {
  const a = first;
  const b = second;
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

function partAll(rats) {
  for (let pass = 0; pass < 6; pass += 1) {
    for (let i = 0; i < rats.length; i += 1) {
      for (let j = i + 1; j < rats.length; j += 1) {
        if (rats[i].out && rats[j].out) partPair(rats[i], rats[j]);
      }
    }
  }
}

export default function createPack(runs, size) {
  const rats = runs.flatMap((plan, i) => {
    const curve = new THREE.CatmullRomCurve3(
      plan.path.map(([x, z]) => new THREE.Vector3(x, 0, z)),
      false,
      'centripetal'
    );
    return Array.from({ length: plan.pack }, (_, follower) =>
      createRat(
        plan,
        curve,
        follower,
        size,
        mulberry32(i * 31 + follower * 7 + 1)
      )
    );
  });
  let time = 0;

  const step = () => {
    time += STEP;
    rats.forEach((entry) => {
      const rat = entry;
      if (rat.out) scamper(rat, rats);
      else {
        rat.wait -= STEP;
        if (rat.wait <= 0) setOff(rat, rats);
      }
      if (rat.out) placeCircles(rat);
    });
    partAll(rats);
  };
  while (time < WARM_UP) step();
  let skipped = 0;

  return {
    rats,
    // Runs the floor up to `seconds` into the shot, letting go of any time
    // lost to a stall.
    advance(seconds) {
      const due = seconds + WARM_UP - skipped;
      if (due - time > MAX_CATCH_UP) skipped += due - time - MAX_CATCH_UP;
      while (time < seconds + WARM_UP - skipped) step();
    },
  };
}
