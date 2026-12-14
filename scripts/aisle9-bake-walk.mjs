/* eslint-disable import/no-extraneous-dependencies */
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';

import draco3d from 'draco3dgltf';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import * as THREE from 'three';

import { REPO_ROOT } from './lib/loadModules.mjs';

// Bakes the top-down collision maps Aisle 9's first-person walk reads: which
// cells a standing person cannot occupy, and how high the ground is. Also picks
// the shelf tops the black hole can pull stock from. Rerun after either store
// model or its element wrapper changes.
//
//   node scripts/aisle9-bake-walk.mjs [--review out-dir]

const OUT = 'src/components/scenes/WebGPU/Aisle9/data/walkMaps.json';
const SHELF_OUT = 'src/components/scenes/WebGPU/Aisle9/data/shelfSpots.json';
const GROUND_CELL = 0.25;
const BODY_RADIUS = 0.24;

const SPACES = {
  indoor: {
    band: [0.3, 1.8],
    bounds: { maxX: 6.2, maxZ: 4.9, minX: -6.9, minZ: -5.9 },
    cell: 0.05,
    element: 'src/components/elements/SevenElevenLow/SevenElevenLow.jsx',
    // The side door is an open gap in the model.
    fences: [{ maxX: 5.9, maxZ: 1.1, minX: 5.7, minZ: -1.5 }],
    ground: null,
    model: '711_low.glb',
    // The staff gate at the end of the counter swings for anyone.
    openings: [{ maxX: -0.5, maxZ: -3, minX: -0.9, minZ: -4.1 }],
    seed: [-1, 1.2],
  },
  outdoor: {
    band: [0.35, 1.8],
    bounds: { maxX: 13.5, maxZ: 10, minX: -19, minZ: -30.5 },
    cell: 0.05,
    element: 'src/components/elements/Aisle9Store/Aisle9Store.jsx',
    // The lot, round the back, and the near lane; the street runs on to the
    // backdrop. The doorway is where the walk ends, not a way in.
    fences: [
      { maxX: 13.5, maxZ: 10, minX: 9.4, minZ: -30.5 },
      { maxX: -3, maxZ: -8.4, minX: -8, minZ: -9.5 },
      { maxX: 13.5, maxZ: 10, minX: -19, minZ: 9.6 },
      { maxX: -16.6, maxZ: 10, minX: -19, minZ: 4 },
    ],
    ground: /^(Asphalt|Parking_lot|Tiles|Grass__)/u,
    model: 'aisle9Store.glb',
    openings: [],
    seed: [-5.8, 0],
  },
};

const HOLE = [-1, 1.5, 0];
const SECURITY_CAMS = [
  [3.35, 3.03, -4.31],
  [5.07, 3.19, 1.59],
  [-5.88, 3.16, 1.93],
];
const SHELF = {
  count: 32,
  flatness: 0.025,
  // How far around a spot has to be level, in cells.
  footing: 1,
  heights: [0.75, 1.75],
  reach: [0.85, 3.4],
  spacing: 0.3,
  // Hanging signs and the ceiling are not shelves.
  topLimit: 2.1,
};

const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({
    'draco3d.decoder': await draco3d.createDecoderModule(),
  });

function readVector(block, prop, fallback) {
  const match = block.match(
    new RegExp(`\\s${prop}=\\{(\\[[^\\]]*\\]|[^}]*)\\}`)
  );
  if (!match) return fallback;
  const values = match[1]
    .replace(/[[\]]/gu, '')
    .split(',')
    .filter((entry) => entry.trim())
    .map((entry) => {
      const [head, divisor] = entry.trim().split('/');
      const sign = head.trim().startsWith('-') ? -1 : 1;
      const bare = head.trim().replace(/^-/u, '');
      const value = bare === 'Math.PI' ? Math.PI : Number(bare);
      if (Number.isNaN(value)) throw new Error(`unreadable ${prop}: ${entry}`);
      return (sign * value) / (divisor ? Number(divisor) : 1);
    });
  return values.length === 1 ? [values[0], values[0], values[0]] : values;
}

// GLTFLoader's node renaming, which is what the wrappers' keys are.
const threeName = (name) => name.replace(/\s/gu, '_').replace(/[[\].:/]/gu, '');

// The element wrapper, not the GLB's node transforms, is what the scene draws.
async function readTriangles({ element, model }) {
  const doc = await io.read(path.join(REPO_ROOT, 'public/models', model));
  const source = await readFile(path.join(REPO_ROOT, element), 'utf8');
  const meshes = new Map(
    doc
      .getRoot()
      .listNodes()
      .filter((node) => node.getMesh())
      .map((node) => [threeName(node.getName()), node.getMesh()])
  );

  return source
    .split('<mesh')
    .slice(1)
    .flatMap((block) => {
      const [, dotted, quoted] = block.match(
        /geometry=\{nodes(?:\.(\w+)|\['([^']+)'\])/u
      );
      const name = dotted ?? quoted;
      const mesh = meshes.get(name);
      if (!mesh) throw new Error(`${model} has no mesh named ${name}`);
      const matrix = new THREE.Matrix4().compose(
        new THREE.Vector3(...readVector(block, 'position', [0, 0, 0])),
        new THREE.Quaternion().setFromEuler(
          new THREE.Euler(...readVector(block, 'rotation', [0, 0, 0]))
        ),
        new THREE.Vector3(...readVector(block, 'scale', [1, 1, 1]))
      );
      return mesh.listPrimitives().map((primitive) => {
        const position = primitive.getAttribute('POSITION');
        const index = primitive.getIndices()?.getArray();
        const count = index?.length ?? position.getCount();
        const point = [];
        const vertices = Array.from({ length: count }, (_, i) =>
          new THREE.Vector3(
            ...position.getElement(index ? index[i] : i, point)
          ).applyMatrix4(matrix)
        );
        return { name, vertices };
      });
    });
}

function clipPolygon(polygon, axis, limit, keepAbove) {
  const side = (p) => (keepAbove ? p[axis] - limit : limit - p[axis]);
  return polygon.flatMap((current, i) => {
    const next = polygon[(i + 1) % polygon.length];
    const a = side(current);
    const b = side(next);
    const out = a >= 0 ? [current] : [];
    if (a >= 0 !== b >= 0) out.push(current.clone().lerp(next, a / (a - b)));
    return out;
  });
}

const isInside = ({ maxX, maxZ, minX, minZ }, x, z) =>
  x >= minX && x <= maxX && z >= minZ && z <= maxZ;

function makeGrid({ maxX, maxZ, minX, minZ }, cell) {
  return {
    cell,
    cols: Math.ceil((maxX - minX) / cell),
    minX,
    minZ,
    rows: Math.ceil((maxZ - minZ) / cell),
  };
}

// Walks every cell a triangle's plan footprint touches, handing back the part
// of the triangle inside that cell.
function eachCell(grid, triangle, visit) {
  const xs = triangle.map((p) => p.x);
  const zs = triangle.map((p) => p.z);
  const col = (x) => Math.floor((x - grid.minX) / grid.cell);
  const row = (z) => Math.floor((z - grid.minZ) / grid.cell);
  const x0 = Math.max(col(Math.min(...xs)), 0);
  const x1 = Math.min(col(Math.max(...xs)), grid.cols - 1);
  const z0 = Math.max(row(Math.min(...zs)), 0);
  const z1 = Math.min(row(Math.max(...zs)), grid.rows - 1);
  for (let z = z0; z <= z1; z += 1) {
    const lowZ = grid.minZ + z * grid.cell;
    const strip = clipPolygon(
      clipPolygon(triangle, 'z', lowZ, true),
      'z',
      lowZ + grid.cell,
      false
    );
    for (let x = x0; x <= x1 && strip.length; x += 1) {
      const lowX = grid.minX + x * grid.cell;
      const piece = clipPolygon(
        clipPolygon(strip, 'x', lowX, true),
        'x',
        lowX + grid.cell,
        false
      );
      if (piece.length) visit(z * grid.cols + x, piece);
    }
  }
}

function eachTriangle(parts, visit) {
  parts.forEach(({ name, vertices }) => {
    for (let i = 0; i < vertices.length; i += 3) {
      visit(vertices.slice(i, i + 3), name);
    }
  });
}

function bakeGround(parts, space) {
  const grid = makeGrid(space.bounds, GROUND_CELL);
  const heights = new Float32Array(grid.cols * grid.rows).fill(-Infinity);
  if (!space.ground) return { grid, heights: heights.fill(0) };
  eachTriangle(parts, (triangle, name) => {
    if (!space.ground.test(name)) return;
    eachCell(grid, triangle, (index, piece) => {
      const top = Math.max(...piece.map((p) => p.y));
      if (top < 0.3) heights[index] = Math.max(heights[index], top);
    });
  });
  const lowest = Math.min(...heights.filter(Number.isFinite));
  return {
    grid,
    heights: heights.map((h) => (Number.isFinite(h) ? h : lowest)),
  };
}

function bakeBlocked(parts, space, ground) {
  const grid = makeGrid(space.bounds, space.cell);
  const blocked = new Uint8Array(grid.cols * grid.rows);
  const groundAt = (index) => {
    const x = ((index % grid.cols) + 0.5) * grid.cell;
    const z = (Math.floor(index / grid.cols) + 0.5) * grid.cell;
    const col = Math.min(Math.floor(x / GROUND_CELL), ground.grid.cols - 1);
    const row = Math.min(Math.floor(z / GROUND_CELL), ground.grid.rows - 1);
    return ground.heights[row * ground.grid.cols + col];
  };
  eachTriangle(parts, (triangle) => {
    eachCell(grid, triangle, (index, piece) => {
      if (blocked[index]) return;
      const x = grid.minX + ((index % grid.cols) + 0.5) * grid.cell;
      const z = grid.minZ + (Math.floor(index / grid.cols) + 0.5) * grid.cell;
      if (space.openings.some((box) => isInside(box, x, z))) return;
      const base = groundAt(index);
      const ys = piece.map((p) => p.y - base);
      if (Math.max(...ys) >= space.band[0] && Math.min(...ys) <= space.band[1])
        blocked[index] = 1;
    });
  });
  return { blocked, grid };
}

// Marks everything a body of BODY_RADIUS cannot reach from the seed as
// blocked, so hollow shelving and rooms behind walls are solid.
function sealUnreachable({ blocked, grid }, { fences, seed }) {
  const { cell, cols, minX, minZ, rows } = grid;
  const solid = blocked.map((value, index) => {
    const x = minX + ((index % cols) + 0.5) * cell;
    const z = minZ + (Math.floor(index / cols) + 0.5) * cell;
    const fenced = fences.some((box) => isInside(box, x, z));
    return value || fenced ? 1 : 0;
  });
  const reach = Math.ceil(BODY_RADIUS / cell);
  const disc = [];
  for (let dz = -reach; dz <= reach; dz += 1)
    for (let dx = -reach; dx <= reach; dx += 1)
      if (Math.hypot(dx, dz) * cell <= BODY_RADIUS) disc.push([dx, dz]);

  const fits = (col, row) =>
    disc.every(([dx, dz]) => {
      const x = col + dx;
      const z = row + dz;
      return x >= 0 && z >= 0 && x < cols && z < rows && !solid[z * cols + x];
    });
  const start = [
    Math.floor((seed[0] - minX) / cell),
    Math.floor((seed[1] - minZ) / cell),
  ];
  if (!fits(...start)) throw new Error(`seed ${seed} is inside an obstacle`);

  const seen = new Uint8Array(cols * rows);
  const open = new Uint8Array(cols * rows);
  const queue = [start];
  seen[start[1] * cols + start[0]] = 1;
  while (queue.length) {
    const [col, row] = queue.pop();
    disc.forEach(([dx, dz]) => {
      open[(row + dz) * cols + col + dx] = 1;
    });
    [
      [col + 1, row],
      [col - 1, row],
      [col, row + 1],
      [col, row - 1],
    ].forEach(([x, z]) => {
      if (x < 0 || z < 0 || x >= cols || z >= rows) return;
      if (seen[z * cols + x] || !fits(x, z)) return;
      seen[z * cols + x] = 1;
      queue.push([x, z]);
    });
  }
  return open.map((value) => (value ? 0 : 1));
}

// Level shelf and display tops around the hole that it can see, nearest first,
// favouring the ones the security cams can see too.
function findShelfSpots(parts, space) {
  const grid = makeGrid(space.bounds, space.cell);
  const tops = new Float32Array(grid.cols * grid.rows).fill(-Infinity);
  eachTriangle(parts, (triangle) => {
    eachCell(grid, triangle, (index, piece) => {
      const top = Math.max(...piece.map((p) => p.y));
      if (top < SHELF.topLimit) tops[index] = Math.max(tops[index], top);
    });
  });
  const topAt = (x, z) =>
    tops[
      Math.floor((z - grid.minZ) / grid.cell) * grid.cols +
        Math.floor((x - grid.minX) / grid.cell)
    ];
  const sees = ([ax, ay, az], [bx, by, bz]) => {
    const steps = Math.ceil(Math.hypot(bx - ax, bz - az) / grid.cell);
    for (let i = 3; i < steps; i += 1) {
      const t = i / steps;
      if (topAt(ax + (bx - ax) * t, az + (bz - az) * t) > ay + (by - ay) * t)
        return false;
    }
    return true;
  };

  const found = [];
  for (let row = 2; row < grid.rows - 2; row += 1) {
    for (let col = 2; col < grid.cols - 2; col += 1) {
      const x = grid.minX + (col + 0.5) * grid.cell;
      const z = grid.minZ + (row + 0.5) * grid.cell;
      const y = tops[row * grid.cols + col];
      const away = Math.hypot(x - HOLE[0], z - HOLE[2]);
      let level = y >= SHELF.heights[0] && y <= SHELF.heights[1];
      for (let dz = -SHELF.footing; level && dz <= SHELF.footing; dz += 1)
        for (let dx = -SHELF.footing; dx <= SHELF.footing; dx += 1)
          if (
            Math.abs(tops[(row + dz) * grid.cols + col + dx] - y) >
            SHELF.flatness
          )
            level = false;
      const item = [x, y + 0.12, z];
      if (
        level &&
        away >= SHELF.reach[0] &&
        away <= SHELF.reach[1] &&
        sees(item, HOLE)
      ) {
        const seen = SECURITY_CAMS.filter((cam) => sees(item, cam)).length;
        found.push({ rank: away - seen * 0.5, seen, spot: [x, y, z] });
      }
    }
  }
  found.sort((a, b) => a.rank - b.rank);
  const picked = [];
  found.forEach((entry) => {
    const clear = picked.every(
      ({ spot }) =>
        Math.hypot(spot[0] - entry.spot[0], spot[2] - entry.spot[2]) >=
        SHELF.spacing
    );
    if (clear && picked.length < SHELF.count) picked.push(entry);
  });
  return picked;
}

function packBits(cells) {
  const bytes = Buffer.alloc(Math.ceil(cells.length / 8));
  cells.forEach((cell, i) => {
    if (cell) bytes[Math.floor(i / 8)] += 2 ** (i % 8);
  });
  return bytes.toString('base64');
}

const reviewDir = process.argv.includes('--review')
  ? process.argv[process.argv.indexOf('--review') + 1]
  : null;

const maps = {};
// eslint-disable-next-line no-restricted-syntax
for (const [id, space] of Object.entries(SPACES)) {
  // eslint-disable-next-line no-await-in-loop
  const parts = await readTriangles(space);
  if (id === 'indoor') {
    const picked = findShelfSpots(parts, space);
    // eslint-disable-next-line no-await-in-loop
    await writeFile(
      path.join(REPO_ROOT, SHELF_OUT),
      `${JSON.stringify(picked.map(({ spot }) => spot.map((v) => Number(v.toFixed(3)))))}\n`
    );
    console.log(
      `wrote ${SHELF_OUT}: ${picked.length} spots, cams see ${picked.map(({ seen }) => seen).join('')}`
    );
  }
  const ground = bakeGround(parts, space);
  const baked = bakeBlocked(parts, space, ground);
  const { grid } = baked;
  const blocked = sealUnreachable(baked, space);
  maps[id] = {
    ...grid,
    blocked: packBits(blocked),
    ground: space.ground
      ? {
          ...ground.grid,
          // A byte of centimetres each, from a metre down.
          heights: Buffer.from(
            ground.heights.map((h) => Math.round((h + 1) * 100))
          ).toString('base64'),
        }
      : null,
  };
  console.log(
    `${id}: ${grid.cols}x${grid.rows}, ${blocked.reduce((a, b) => a + b, 0)} blocked cells`
  );
  if (reviewDir) {
    // eslint-disable-next-line no-await-in-loop
    await sharp(Buffer.from(blocked.map((cell) => (cell ? 0 : 255))), {
      raw: { channels: 1, height: grid.rows, width: grid.cols },
    })
      .resize({
        kernel: 'nearest',
        width: grid.cols * (id === 'indoor' ? 4 : 2),
      })
      .png()
      .toFile(path.join(reviewDir, `walk-${id}.png`));
  }
}

const file = path.join(REPO_ROOT, OUT);
await mkdir(path.dirname(file), { recursive: true });
await writeFile(file, `${JSON.stringify(maps)}\n`);
console.log(`wrote ${OUT}`);
