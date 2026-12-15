import * as THREE from 'three';

// A rat's fright of the visitor walking among them, and the floor it may flee
// over. Lengths are in metres.

const RANGE = 2;
const FULL = 0.8;
const CLOSE = 0.45;
const ATTACK = 14;
const RELEASE = 2.4;
const STEP = 1 / 60;
const LOOK = [0.2, 0.45, 0.7];
const TURNS = [0, 0.6, -0.6, 1.2, -1.2, 1.9, -1.9, Math.PI];
const SPARE = 0.3;
const SLACK = 0.05;

const wrap = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle));

// Eases `scare` up quickly as the visitor comes within range, and back down
// slowly once they are gone.
export function frighten(entry, visitor) {
  const rat = entry;
  rat.away = 0;
  let target = 0;
  if (visitor.active) {
    const dx = rat.x - visitor.x;
    const dz = rat.z - visitor.z;
    const gap = Math.hypot(dx, dz);
    target = THREE.MathUtils.clamp((RANGE - gap) / (RANGE - FULL), 0, 1);
    rat.away = Math.atan2(dz, dx);
  }
  const rate = target > rat.scare ? ATTACK : RELEASE;
  rat.scare += (target - rat.scare) * Math.min(rate * STEP, 1);
  if (target === 0 && rat.scare < 0.01) rat.scare = 0;
}

// The heading that runs from the visitor as much as `scare` says, over what
// the rat was already aiming at.
export function fleeAim(rat, aim) {
  const x = Math.cos(aim) * (1 - rat.scare) + Math.cos(rat.away) * rat.scare;
  const z = Math.sin(aim) * (1 - rat.scare) + Math.sin(rat.away) * rat.scare;
  return Math.atan2(z, x);
}

// A rat may squeeze where its run goes, so what it is told to keep clear of is
// measured against the run, not against a person's body.
export function roomFor(rat, clearance, runX, runZ) {
  return Math.max(
    Math.min(clearance(rat.x, rat.z), clearance(runX, runZ), SPARE) - SLACK,
    0
  );
}

function open(rat, angle, need, clearance) {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  return LOOK.every(
    (reach) => clearance(rat.x + cos * reach, rat.z + sin * reach) >= need
  );
}

// The first heading near `aim`, leaning toward the way the rat already faces,
// whose way ahead is open.
export function steerClear(rat, aim, need, clearance) {
  const lean = wrap(rat.heading - aim) >= 0 ? 1 : -1;
  const found = TURNS.find((turn) =>
    open(rat, aim + turn * lean, need, clearance)
  );
  return found === undefined ? aim : aim + found * lean;
}

// Slides a rat out to arm's length from the visitor, where the floor allows.
export function keepOff(entry, visitor, need, clearance) {
  const rat = entry;
  const dx = rat.x - visitor.x;
  const dz = rat.z - visitor.z;
  const gap = Math.hypot(dx, dz);
  if (gap >= CLOSE || gap < 1e-4) return;
  const x = visitor.x + (dx / gap) * CLOSE;
  const z = visitor.z + (dz / gap) * CLOSE;
  if (clearance(x, z) < need) return;
  rat.x = x;
  rat.z = z;
}
