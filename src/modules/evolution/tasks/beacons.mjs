export const BEACON = {
  target: 0,
  aim: 3,
  ally: 6,
  rival: 9,
  motion: 12,
  flags: 14,
};

export function writeBeacon(frame, x, z, out, offset) {
  const rx = x - frame.cx;
  const rz = z - frame.cz;
  const ls = rx * frame.fz - rz * frame.fx;
  const lf = rx * frame.fx + rz * frame.fz;
  const d = Math.hypot(ls, lf);
  const k = 1 / Math.max(d, 1);
  out[offset] = ls * k;
  out[offset + 1] = lf * k;
  out[offset + 2] = Math.tanh(d / 4);
}

export function writeMotion(frame, vx, vz, out, offset) {
  out[offset] = Math.tanh((vx * frame.fz - vz * frame.fx) / 3);
  out[offset + 1] = Math.tanh((vx * frame.fx + vz * frame.fz) / 3);
}

export function clearBeacon(out, offset) {
  out[offset] = 0;
  out[offset + 1] = 0;
  out[offset + 2] = 0;
}
