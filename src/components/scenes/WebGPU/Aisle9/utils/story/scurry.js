import * as THREE from 'three';

import { mulberry32 } from '@utils/noise2d';

import { lookOut, partAll, placeCircles } from './ratBody';
import { fleeAim, frighten, keepOff, roomFor, steerClear } from './ratFlee';

// A rat pack that shares the floor. Every rat heads along its own run, but
// steers around, waits for and finally is pushed clear of the others, so no
// two ever stand in the same spot. When a visitor walks among them they run
// from it, then return to their run. Lengths are in metres.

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
const SPRINT = 0.8;
const OFF_RUN = 0.6;
const SPOOKED = 0.5;
const SQUEAK = { dodge: 0.5, flee: 0.85, go: 0.4, start: 0.5 };

const between = ([low, high], random) => low + (high - low) * random();

function createRat(run, curve, follower, random) {
  let wait = run.first + WARM_UP;
  for (let i = 0; i < follower; i += 1) wait += between(STAGGER, random);
  return {
    age: 0,
    along: 0,
    away: 0,
    circles: Array.from({ length: 6 }, () => ({ x: 0, z: 0 })),
    cruise: between(CRUISE, random),
    curve,
    dodging: false,
    every: run.every,
    floor: run.floor ?? null,
    glow: run.glow,
    heading: 0,
    lane: follower ? (random() * 2 - 1) * LANE : 0,
    length: curve.getLength(),
    out: false,
    random,
    scare: 0,
    size: run.size * (0.85 + random() * 0.3),
    speed: 0,
    spooked: false,
    stride: 0,
    voice: mulberry32(run.seed * 31 + follower * 7 + 5001),
    wait,
    x: 0,
    z: 0,
  };
}

const point = new THREE.Vector3();
const tangent = new THREE.Vector3();

function lanePoint(rat, along) {
  const u = Math.min(along / rat.length, 1);
  rat.curve.getPointAt(u, point);
  rat.curve.getTangentAt(u, tangent);
  point.x -= tangent.z * rat.lane;
  point.z += tangent.x * rat.lane;
}

function setOff(entry, rats, ctx) {
  const rat = entry;
  lanePoint(rat, 0);
  const { visitor } = ctx;
  const watched =
    visitor.active && Math.hypot(point.x - visitor.x, point.z - visitor.z) < 3;
  const crowded = rats.some(
    (other) =>
      other.out &&
      other.circles.some((c) => Math.hypot(c.x - point.x, c.z - point.z) < ROOM)
  );
  if (crowded || watched) return;
  rat.out = true;
  rat.along = 0;
  rat.age = 0;
  rat.x = point.x;
  rat.z = point.z;
  rat.heading = Math.atan2(tangent.z, tangent.x);
  rat.speed = rat.cruise;
  rat.dash = between(DASH, rat.random);
  rat.pause = 0;
  rat.scare = 0;
  rat.spooked = false;
  placeCircles(rat);
  ctx.squeak(rat, 'start');
}

const wrap = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle));

function noteReasons(entry, clear, ctx) {
  const rat = entry;
  if (clear < 0.4 && !rat.dodging) {
    rat.dodging = true;
    ctx.squeak(rat, 'dodge');
  } else if (clear > 0.8) rat.dodging = false;
  if (rat.scare > SPOOKED && !rat.spooked) {
    rat.spooked = true;
    ctx.squeak(rat, 'flee');
  } else if (rat.scare < 0.15) rat.spooked = false;
}

function scamper(entry, rats, ctx) {
  const rat = entry;
  rat.age += STEP;
  lanePoint(rat, rat.along + LOOK_AHEAD);
  const runX = point.x;
  const runZ = point.z;
  const { clear, turn } = lookOut(rat, rats);
  frighten(rat, ctx.visitor);
  noteReasons(rat, clear, ctx);
  let aim = Math.atan2(runZ - rat.z, runX - rat.x) + turn;
  const room = roomFor(rat, ctx.clearance, runX, runZ);
  if (rat.scare > 0) aim = fleeAim(rat, aim);
  if (rat.scare > 0 || Math.hypot(runX - rat.x, runZ - rat.z) > OFF_RUN)
    aim = steerClear(rat, aim, room, ctx.clearance);
  const fright = 1 + SPRINT * rat.scare;
  let wanted = rat.cruise * clear * fright;
  if (rat.scare >= 0.3) rat.pause = 0;
  if (rat.pause > 0) {
    rat.pause -= STEP;
    wanted = 0;
    if (rat.pause <= 0) ctx.squeak(rat, 'go');
  } else {
    rat.dash -= rat.speed * STEP;
    if (rat.dash <= 0) {
      rat.dash = between(DASH, rat.random);
      rat.pause = between(PAUSE, rat.random);
    }
  }
  const accel = ACCELERATION * fright * STEP;
  rat.speed += THREE.MathUtils.clamp(wanted - rat.speed, -accel, accel);
  const moving = Math.min(rat.speed / 0.8, 1);
  const swing = TURN_RATE * fright * STEP * moving;
  rat.heading += THREE.MathUtils.clamp(wrap(aim - rat.heading), -swing, swing);
  rat.x += Math.cos(rat.heading) * rat.speed * STEP;
  rat.z += Math.sin(rat.heading) * rat.speed * STEP;
  if (ctx.visitor.active) keepOff(rat, ctx.visitor, room, ctx.clearance);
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

// `options.clearance(x, z)` is how far a spot is from the nearest wall, and
// `pack.onSqueak(rat, kind)` hears the rats that have a reason to cry out.
// Set `pack.visitor` to the walker's spot, and `active` while there is one.
export default function createPack(runs, options = {}) {
  const rats = runs.flatMap((plan) => {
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
        mulberry32(plan.seed * 31 + follower * 7 + 1)
      )
    );
  });
  let time = 0;
  const pack = {
    onSqueak: null,
    rats,
    visitor: { active: false, x: 0, z: 0 },
  };
  const ctx = {
    clearance: options.clearance ?? (() => 1),
    squeak(rat, kind) {
      const roll = rat.voice();
      if (time > WARM_UP && roll < SQUEAK[kind]) pack.onSqueak?.(rat, kind);
    },
    visitor: pack.visitor,
  };

  const step = () => {
    time += STEP;
    rats.forEach((entry) => {
      const rat = entry;
      if (rat.out) scamper(rat, rats, ctx);
      else {
        rat.wait -= STEP;
        if (rat.wait <= 0) setOff(rat, rats, ctx);
      }
      if (rat.out) placeCircles(rat);
    });
    partAll(rats);
  };
  while (time < WARM_UP) step();
  let skipped = 0;

  // Runs the floor up to `seconds` into the shot, letting go of any time
  // lost to a stall.
  pack.advance = (seconds) => {
    const due = seconds + WARM_UP - skipped;
    if (due - time > MAX_CATCH_UP) skipped += due - time - MAX_CATCH_UP;
    while (time < seconds + WARM_UP - skipped) step();
  };
  pack.now = () => time;
  return pack;
}
