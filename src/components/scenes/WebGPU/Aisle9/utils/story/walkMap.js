import maps from '../../data/walkMaps.json';

// The baked plan of where a person fits (scripts/aisle9-bake-walk.mjs), as a
// distance field: how far any spot is from the nearest shelf, wall or fence.

export const BODY_RADIUS = 0.24;
const MAX_STEP = 0.08;

function unpackBits(base64, length) {
  const bytes = atob(base64);
  return Uint8Array.from(
    { length },
    (_, i) => Math.floor(bytes.charCodeAt(Math.floor(i / 8)) / 2 ** (i % 8)) % 2
  );
}

function buildDistance({ blocked, cell, cols, rows }) {
  const solid = unpackBits(blocked, cols * rows);
  const field = Float32Array.from(solid, (value) => (value ? 0 : 1e6));
  const relax = (index, other, cost) => {
    if (field[other] + cost < field[index]) field[index] = field[other] + cost;
  };
  const diagonal = Math.SQRT2;
  for (let z = 1; z < rows - 1; z += 1) {
    for (let x = 1; x < cols - 1; x += 1) {
      const i = z * cols + x;
      relax(i, i - 1, 1);
      relax(i, i - cols, 1);
      relax(i, i - cols - 1, diagonal);
      relax(i, i - cols + 1, diagonal);
    }
  }
  for (let z = rows - 2; z > 0; z -= 1) {
    for (let x = cols - 2; x > 0; x -= 1) {
      const i = z * cols + x;
      relax(i, i + 1, 1);
      relax(i, i + cols, 1);
      relax(i, i + cols + 1, diagonal);
      relax(i, i + cols - 1, diagonal);
    }
  }
  return field.map((value) => value * cell);
}

const clamp = (value, low, high) => Math.min(Math.max(value, low), high);

function sampleGrid({ cell, cols, minX, minZ, rows }, values, x, z) {
  const gx = clamp((x - minX) / cell - 0.5, 0, cols - 1.001);
  const gz = clamp((z - minZ) / cell - 0.5, 0, rows - 1.001);
  const col = Math.floor(gx);
  const row = Math.floor(gz);
  const fx = gx - col;
  const fz = gz - row;
  const i = row * cols + col;
  return (
    (values[i] * (1 - fx) + values[i + 1] * fx) * (1 - fz) +
    (values[i + cols] * (1 - fx) + values[i + cols + 1] * fx) * fz
  );
}

function unpackHeights(base64) {
  return Float32Array.from(
    atob(base64),
    (letter) => letter.charCodeAt(0) / 100 - 1
  );
}

function createWalkMap(map) {
  const heights = map.ground && unpackHeights(map.ground.heights);
  const distance = buildDistance(map);
  const clearance = (x, z) => sampleGrid(map, distance, x, z);

  // Slides a spot out of whatever it overlaps, along the way out.
  const settle = (spot) => {
    const out = spot;
    for (let i = 0; i < 4; i += 1) {
      const gap = BODY_RADIUS - clearance(out.x, out.z);
      if (gap <= 0) return;
      const dx =
        clearance(out.x + 0.05, out.z) - clearance(out.x - 0.05, out.z);
      const dz =
        clearance(out.x, out.z + 0.05) - clearance(out.x, out.z - 0.05);
      const length = Math.hypot(dx, dz);
      if (length < 1e-5) return;
      out.x += (dx / length) * gap;
      out.z += (dz / length) * gap;
    }
  };

  return {
    clearance,
    groundAt: (x, z) =>
      map.ground ? sampleGrid(map.ground, heights, x, z) : 0,
    // Moves in steps shorter than the body is wide, so no frame rate and no
    // speed can carry someone through a shelf.
    move(spot, dx, dz) {
      const out = spot;
      const steps = Math.ceil(Math.hypot(dx, dz) / MAX_STEP) || 1;
      for (let i = 0; i < steps; i += 1) {
        const { x, z } = out;
        out.x += dx / steps;
        out.z += dz / steps;
        settle(out);
        if (clearance(out.x, out.z) < BODY_RADIUS * 0.75) {
          out.x = x;
          out.z = z;
        }
      }
    },
  };
}

const built = {};

export default function getWalkMap(space) {
  built[space] ??= createWalkMap(maps[space]);
  return built[space];
}
