import * as THREE from 'three/webgpu';

// Surgical stainless-steel instrument tray dimensions (world units).
export const TRAY_HALF_X = 4.35;
export const TRAY_HALF_Z = 2.95;
export const TRAY_CORNER_R = 0.72;
export const TRAY_WALL_H = 0.42;
export const TRAY_FLOOR_Y = 0.0;

// Inner sculptable region comfortably clear of the sloped wall & fillet.
export const SCULPT_HALF_X = 3.55;
export const SCULPT_HALF_Z = 2.15;

// Signed distance to a rounded rectangle centered at the origin.
export function roundedRectSdf(x, z, hx, hz, r) {
  const qx = Math.abs(x) - (hx - r);
  const qz = Math.abs(z) - (hz - r);
  const outside = Math.hypot(Math.max(qx, 0), Math.max(qz, 0));
  const inside = Math.min(Math.max(qx, qz), 0);
  return outside + inside - r;
}

// Builds a closed rounded-rectangle loop with uniform angular corner steps
// and clean straight runs, returning points { x, z, nx, nz, u } where
// (nx, nz) is the outward unit normal and u is normalized arc length.
function sampleRoundedRectLoop(hx, hz, r, cornerSegs = 22, sideSegs = 20) {
  const pts = [];
  const straightX = hx - r;
  const straightZ = hz - r;

  const pushArc = (cx, cz, startA, endA) => {
    for (let i = 0; i < cornerSegs; i += 1) {
      const a = startA + ((endA - startA) * i) / cornerSegs;
      const nx = Math.cos(a);
      const nz = Math.sin(a);
      pts.push({ x: cx + nx * r, z: cz + nz * r, nx, nz });
    }
  };
  const pushEdge = (x0, z0, x1, z1, nx, nz) => {
    for (let i = 0; i < sideSegs; i += 1) {
      const t = i / sideSegs;
      pts.push({
        x: x0 + (x1 - x0) * t,
        z: z0 + (z1 - z0) * t,
        nx,
        nz,
      });
    }
  };

  // Counter-clockwise in XZ when viewed from +Y:
  pushArc(straightX, straightZ, 0, Math.PI * 0.5);
  pushEdge(straightX, hz, -straightX, hz, 0, 1);
  pushArc(-straightX, straightZ, Math.PI * 0.5, Math.PI);
  pushEdge(-hx, straightZ, -hx, -straightZ, -1, 0);
  pushArc(-straightX, -straightZ, Math.PI, Math.PI * 1.5);
  pushEdge(-straightX, -hz, straightX, -hz, 0, -1);
  pushArc(straightX, -straightZ, Math.PI * 1.5, Math.PI * 2);
  pushEdge(hx, -straightZ, hx, straightZ, 1, 0);

  let total = 0;
  for (let i = 0; i < pts.length; i += 1) {
    const next = pts[(i + 1) % pts.length];
    pts[i].u = total;
    total += Math.hypot(next.x - pts[i].x, next.z - pts[i].z);
  }
  for (let i = 0; i < pts.length; i += 1) {
    pts[i].u /= total;
  }
  return pts;
}

// Cross-section profile of a real stamped stainless-steel surgical pan:
// (offset along outward normal from inner floor edge, y height)
// Includes: subtle stamped floor groove -> rounded bottom fillet -> flared
// side wall -> rolled tubular lip -> underside return skirt.
const WALL_PROFILE = [
  [-0.56, 0.0], // flat pan joins floor cap here
  [-0.44, -0.008], // outer shoulder of stamped perimeter drainage groove
  [-0.38, -0.018], // bottom of stamped groove
  [-0.32, -0.008], // inner shoulder of stamped groove
  [-0.22, 0.0], // flat rim before bottom fillet
  [-0.1, 0.014], // fillet start
  [-0.01, 0.048], // fillet mid
  [0.055, 0.11], // fillet upper
  [0.105, 0.21], // flared wall mid
  [0.155, 0.34], // flared wall upper
  [0.185, 0.405], // approaching rolled bead lip
  [0.23, 0.445], // top inner curl of rolled lip
  [0.29, 0.455], // apex of rolled stainless bead
  [0.345, 0.432], // outer top of rolled lip
  [0.37, 0.385], // outer edge of rolled lip
  [0.352, 0.338], // bottom of rolled lip tuck
  [0.305, 0.325], // lip return under-edge
  [0.235, 0.332], // outer wall tuck
  [0.185, 0.24], // outer wall descending
  [0.115, 0.08], // outer bottom curve
  [0.03, -0.02], // bottom outer edge
  [-0.16, -0.045], // flat underside resting margin
];

// Builds the complete watertight surgical tray mesh: a subdivided rounded-rect
// flat floor seamlessly welded to the swept profile wall & rolled rim.
export function buildSurgicalTrayGeometry() {
  const innerHx = TRAY_HALF_X - 0.18;
  const innerHz = TRAY_HALF_Z - 0.18;
  const innerR = TRAY_CORNER_R;

  const loop = sampleRoundedRectLoop(innerHx, innerHz, innerR, 20, 18);
  const ringLen = loop.length;
  const profLen = WALL_PROFILE.length;

  const positions = [];
  const uvs = [];
  const indices = [];

  // 1. Swept wall + groove + rolled lip rings.
  for (let p = 0; p < profLen; p += 1) {
    const [outDist, py] = WALL_PROFILE[p];
    const v = p / (profLen - 1);
    for (let i = 0; i < ringLen; i += 1) {
      const pt = loop[i];
      positions.push(pt.x + pt.nx * outDist, py, pt.z + pt.nz * outDist);
      uvs.push(pt.u * 6, v);
    }
  }

  for (let p = 0; p < profLen - 1; p += 1) {
    const r0 = p * ringLen;
    const r1 = (p + 1) * ringLen;
    for (let i = 0; i < ringLen; i += 1) {
      const next = (i + 1) % ringLen;
      const a = r0 + i;
      const b = r0 + next;
      const c = r1 + next;
      const d = r1 + i;
      // Consistent outward/upward winding across groove, fillet, inner wall & lip.
      indices.push(a, b, c, a, c, d);
    }
  }

  // 2. Smooth multi-ring flat pan floor closing the inner boundary cleanly
  // (avoids long skinny fan triangles across the brushed metal reflections).
  const floorStartDist = WALL_PROFILE[0][0];
  const floorRings = 6;
  const ringBase = [0]; // ring 0 is already prof ring 0
  for (let r = 1; r <= floorRings; r += 1) {
    const scale = 1 - r / (floorRings + 0.5);
    const startIdx = positions.length / 3;
    ringBase.push(startIdx);
    for (let i = 0; i < ringLen; i += 1) {
      const pt = loop[i];
      const bx = pt.x + pt.nx * floorStartDist;
      const bz = pt.z + pt.nz * floorStartDist;
      const fx = bx * scale;
      const fz = bz * scale;
      positions.push(fx, TRAY_FLOOR_Y, fz);
      uvs.push(fx * 0.25 + 0.5, fz * 0.25 + 0.5);
    }
  }

  // Connect concentric floor rings inward with +Y upward normals.
  for (let r = 0; r < floorRings; r += 1) {
    const outer = ringBase[r];
    const inner = ringBase[r + 1];
    for (let i = 0; i < ringLen; i += 1) {
      const next = (i + 1) % ringLen;
      indices.push(
        outer + i,
        inner + next,
        outer + next,
        outer + i,
        inner + i,
        inner + next
      );
    }
  }

  // Center cap vertex with +Y upward normals.
  const centerIdx = positions.length / 3;
  positions.push(0, TRAY_FLOOR_Y, 0);
  uvs.push(0.5, 0.5);
  const innermost = ringBase[floorRings];
  for (let i = 0; i < ringLen; i += 1) {
    const next = (i + 1) % ringLen;
    indices.push(innermost + i, centerIdx, innermost + next);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// Four thin dark neoprene underside pads lifting the tray ~2cm off the table
// so a crisp grounded shadow rim reads underneath the steel pan.
export function buildTrayFeetGeometry() {
  const geo = new THREE.CylinderGeometry(0.24, 0.28, 0.05, 18);
  geo.translate(0, -0.06, 0);
  return geo;
}
