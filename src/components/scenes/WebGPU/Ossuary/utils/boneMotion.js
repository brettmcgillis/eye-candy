/* eslint-disable no-param-reassign */
// ID-tracked spring lifecycle reconciler for Slide/Play & live sculpting.
// Zero per-frame heap allocations during step().

const clamp01 = (v) => Math.min(1, Math.max(0, v));

// Wraps angular delta into [-PI, PI] for smooth rotational interpolation.
function shortestAngleDelta(from, to) {
  let d = (to - from) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export function createBoneMotionState() {
  return {
    live: new Map(),
  };
}

// Reconciles incoming layout items against the live pool by deterministic ID.
// Returns { entered, leaving } counts so audio can trigger crisp bone clacks.
export function syncBoneMotion(state, nextItems, instant = false) {
  const { live } = state;
  const seen = new Set();
  let entered = 0;
  let leaving = 0;

  for (let i = 0; i < nextItems.length; i += 1) {
    const t = nextItems[i];
    seen.add(t.id);
    const existing = live.get(t.id);
    if (existing && existing.kind === t.kind) {
      existing.tx = t.x;
      existing.ty = t.y;
      existing.tz = t.z;
      existing.trx = t.rx;
      existing.try = t.ry;
      existing.trz = t.rz;
      existing.tsx = t.sx;
      existing.tsy = t.sy;
      existing.tsz = t.sz;
      existing.age = t.age;
      existing.grime = t.grime;
      existing.leaving = false;
      if (instant) {
        existing.x = t.x;
        existing.y = t.y;
        existing.z = t.z;
        existing.rx = t.rx;
        existing.ry = t.ry;
        existing.rz = t.rz;
        existing.sx = t.sx;
        existing.sy = t.sy;
        existing.sz = t.sz;
        existing.grow = 1;
      }
    } else {
      entered += 1;
      live.set(t.id, {
        id: t.id,
        kind: t.kind,
        x: t.x,
        y: instant ? t.y : t.y - 0.14,
        z: t.z,
        rx: t.rx,
        ry: t.ry,
        rz: t.rz,
        sx: t.sx,
        sy: t.sy,
        sz: t.sz,
        tx: t.x,
        ty: t.y,
        tz: t.z,
        trx: t.rx,
        try: t.ry,
        trz: t.rz,
        tsx: t.sx,
        tsy: t.sy,
        tsz: t.sz,
        age: t.age,
        grime: t.grime,
        seed: t.seed,
        grow: instant ? 1 : 0.001,
        leaving: false,
      });
    }
  }

  live.forEach((entry, id) => {
    if (!seen.has(id)) {
      if (instant) {
        live.delete(id);
      } else if (!entry.leaving) {
        entry.leaving = true;
        leaving += 1;
      }
    }
  });

  return { entered, leaving };
}

// Advances all live bone springs by `dt` seconds. Returns true if anything moved.
export function stepBoneMotion(state, dt) {
  const { live } = state;
  const clampedDt = Math.min(0.05, Math.max(0.001, dt));
  const followAlpha = 1 - Math.exp(-14 * clampedDt);
  const growRate = 7.5 * clampedDt;
  const leaveRate = 9.5 * clampedDt;
  let dirty = false;

  live.forEach((b, id) => {
    if (b.leaving) {
      b.grow -= leaveRate;
      b.y -= 0.45 * clampedDt;
      dirty = true;
      if (b.grow <= 0.01) {
        live.delete(id);
      }
      return;
    }

    if (b.grow < 1) {
      b.grow = clamp01(b.grow + growRate);
      dirty = true;
    }

    const dx = b.tx - b.x;
    const dy = b.ty - b.y;
    const dz = b.tz - b.z;
    if (Math.abs(dx) > 1e-4 || Math.abs(dy) > 1e-4 || Math.abs(dz) > 1e-4) {
      b.x += dx * followAlpha;
      b.y += dy * followAlpha;
      b.z += dz * followAlpha;
      dirty = true;
    }

    const drx = shortestAngleDelta(b.rx, b.trx);
    const dry = shortestAngleDelta(b.ry, b.try);
    const drz = shortestAngleDelta(b.rz, b.trz);
    if (Math.abs(drx) > 1e-4 || Math.abs(dry) > 1e-4 || Math.abs(drz) > 1e-4) {
      b.rx += drx * followAlpha;
      b.ry += dry * followAlpha;
      b.rz += drz * followAlpha;
      dirty = true;
    }

    const dsx = b.tsx - b.sx;
    const dsy = b.tsy - b.sy;
    const dsz = b.tsz - b.sz;
    if (Math.abs(dsx) > 1e-4 || Math.abs(dsy) > 1e-4 || Math.abs(dsz) > 1e-4) {
      b.sx += dsx * followAlpha;
      b.sy += dsy * followAlpha;
      b.sz += dsz * followAlpha;
      dirty = true;
    }
  });

  return dirty;
}

// Smooth snappy spring curve with subtle overshoot for entering bones.
export function growScaleFactor(grow, leaving) {
  if (leaving) return grow * grow;
  if (grow >= 1) return 1;
  const s = 1 - grow;
  return 1 - s * s * s + Math.sin(grow * Math.PI) * 0.09;
}
