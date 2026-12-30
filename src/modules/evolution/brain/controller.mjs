import { forwardMlp, initMlp, mlpSize } from './mlp.mjs';

export const TASK_OBS = 16;
const MUSCLE_FEATURES = 9;
const CLOCKS = [1.1, 2.3];

export const BRAIN_KINDS = ['mlp', 'muscle'];

export function brainSpec(kind, body, hidden) {
  if (kind === 'muscle') {
    return {
      inputs: MUSCLE_FEATURES + TASK_OBS + CLOCKS.length * 2,
      hidden: hidden ?? 16,
      outputs: 1,
    };
  }
  return {
    inputs: (body.pos.length / 3) * 6 + TASK_OBS,
    hidden: hidden ?? 32,
    outputs: body.l0.length,
  };
}

export function brainParamCount(kind, body, hidden) {
  return mlpSize(brainSpec(kind, body, hidden));
}

export function createBrain({ kind = 'mlp', body, hidden, rng }) {
  const spec = brainSpec(kind, body, hidden);
  return {
    kind,
    hidden: spec.hidden,
    minA: 0.5,
    maxAbsDa: 0.3,
    params: initMlp(spec, rng, kind === 'muscle' ? 2 : 0.1),
  };
}

export function bodyFrame(world, entry, frame) {
  const c = (entry.vertexStart + entry.body.centerVertex) * 3;
  const f = (entry.vertexStart + entry.body.forwardVertex) * 3;
  const p = world.pos0;
  let fx = p[f] - p[c];
  let fz = p[f + 2] - p[c + 2];
  const len = Math.hypot(fx, fz) || 1;
  fx /= len;
  fz /= len;
  frame.cx = p[c];
  frame.cy = p[c + 1];
  frame.cz = p[c + 2];
  frame.fx = fx;
  frame.fz = fz;
  return frame;
}

function writeBodyInput(world, entry, frame, input) {
  const { vertexStart, vertexCount } = entry;
  const { cx, cy, cz, fx, fz } = frame;
  const velBase = vertexCount * 3;
  for (let i = 0; i < vertexCount; i += 1) {
    const o = (vertexStart + i) * 3;
    const px = world.pos0[o] - cx;
    const pz = world.pos0[o + 2] - cz;
    input[i * 3] = px * fz - pz * fx;
    input[i * 3 + 1] = world.pos0[o + 1] - cy;
    input[i * 3 + 2] = px * fx + pz * fz;
    const vx = world.vel0[o];
    const vz = world.vel0[o + 2];
    input[velBase + i * 3] = vx * fz - vz * fx;
    input[velBase + i * 3 + 1] = world.vel0[o + 1];
    input[velBase + i * 3 + 2] = vx * fx + vz * fz;
  }
}

function applyDelta(world, entry, brain, m, da) {
  const i = entry.muscleStart + m;
  const d = Math.max(-brain.maxAbsDa, Math.min(brain.maxAbsDa, da));
  world.a[i] = Math.max(brain.minA, Math.min(1, world.a[i] + d));
}

function applyTarget(world, entry, brain, m, out) {
  const i = entry.muscleStart + m;
  const target = brain.minA + (1 - brain.minA) * (0.5 + 0.5 * out);
  applyDelta(world, entry, brain, m, target - world.a[i]);
}

function writeMuscleInputs(
  world,
  entry,
  frame,
  input,
  brain,
  spec,
  out,
  hiddenBuf
) {
  const { muscles, l0 } = entry.body;
  const { cx, cy, cz, fx, fz } = frame;
  const p = world.pos0;
  const v = world.vel0;
  const base = entry.vertexStart;
  for (let m = 0; m < l0.length; m += 1) {
    const i = (base + muscles[m * 2]) * 3;
    const j = (base + muscles[m * 2 + 1]) * 3;
    const dx = p[j] - p[i];
    const dy = p[j + 1] - p[i + 1];
    const dz = p[j + 2] - p[i + 2];
    const l = Math.hypot(dx, dy, dz) || 1e-6;
    const mx = (p[i] + p[j]) * 0.5 - cx;
    const mz = (p[i + 2] + p[j + 2]) * 0.5 - cz;
    const rate =
      ((v[j] - v[i]) * dx +
        (v[j + 1] - v[i + 1]) * dy +
        (v[j + 2] - v[i + 2]) * dz) /
      l;
    input[0] = mx * fz - mz * fx;
    input[1] = (p[i + 1] + p[j + 1]) * 0.5 - cy;
    input[2] = mx * fx + mz * fz;
    input[3] = Math.abs(dx * fz - dz * fx) / l;
    input[4] = Math.abs(dy) / l;
    input[5] = Math.abs(dx * fx + dz * fz) / l;
    input[6] = l / l0[m] - 1;
    input[7] = rate / l0[m];
    input[8] = world.a[entry.muscleStart + m];
    forwardMlp(spec, brain.params, input, out, hiddenBuf);
    applyTarget(world, entry, brain, m, out[0]);
  }
}

export function createController(brain, entry) {
  const spec = brainSpec(brain.kind, entry.body, brain.hidden);
  const input = new Float64Array(spec.inputs);
  const out = new Float64Array(spec.outputs);
  const hiddenBuf = new Float64Array(spec.hidden);
  const frame = {};
  return {
    brain,
    frame,
    sense(world) {
      bodyFrame(world, entry, frame);
    },
    act(world, taskObs) {
      if (brain.kind === 'mlp') {
        writeBodyInput(world, entry, frame, input);
        input.set(taskObs, spec.inputs - TASK_OBS);
        forwardMlp(spec, brain.params, input, out, hiddenBuf);
        for (let m = 0; m < spec.outputs; m += 1)
          applyDelta(world, entry, brain, m, out[m]);
        return;
      }
      input.set(taskObs, MUSCLE_FEATURES);
      const t = world.time;
      CLOCKS.forEach((hz, k) => {
        input[MUSCLE_FEATURES + TASK_OBS + k * 2] = Math.sin(
          2 * Math.PI * hz * t
        );
        input[MUSCLE_FEATURES + TASK_OBS + k * 2 + 1] = Math.cos(
          2 * Math.PI * hz * t
        );
      });
      writeMuscleInputs(
        world,
        entry,
        frame,
        input,
        brain,
        spec,
        out,
        hiddenBuf
      );
    },
  };
}
