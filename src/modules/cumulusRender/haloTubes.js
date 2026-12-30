import { BufferGeometry, Float32BufferAttribute } from 'three';

const TAU = Math.PI * 2;
const TUBE_RADIUS = 0.465;
const DOME_ROWS = 6;

// One closed or capped tube per ring band. `grow` (0 to 1 per band) lays only
// that share of a ring, closed with rounded ends so it reads as a clay snake.
export default function haloTubes(innerRadius, bands, cut, grow = null) {
  const geometry = new BufferGeometry();
  const positions = [];
  const indices = [];
  const arc = cut ? TAU * 0.75 : TAU;
  const sides = bands.length > 24 ? 12 : 20;
  let edge = innerRadius;

  bands.forEach(({ width }, band) => {
    const start = indices.length;
    const center = edge + width / 2;
    const radius = width * TUBE_RADIUS;
    const share = grow ? Math.min(1, grow[band]) : 1;
    edge += width;
    if (share <= 0.02) {
      geometry.addGroup(start, 0, band);
      return;
    }
    const partial = share < 1;
    const closed = !cut && !partial;
    const sweep = arc * share;
    const segments = Math.max(
      2,
      Math.ceil(sweep * Math.min(42, 20 + center * 10))
    );
    const first = positions.length / 3;
    function point(angle, radial, depth) {
      const r =
        center +
        radial +
        0.007 * Math.cos(9 * angle) +
        0.009 * Math.sin(5 * angle);
      positions.push(
        r * Math.cos(angle),
        r * Math.sin(angle),
        depth + 0.01 * Math.cos(7 * angle + band * 0.6)
      );
    }
    function row(angle, scale) {
      for (let j = 0; j < sides; j += 1) {
        const phi = (TAU * j) / sides;
        point(
          angle,
          radius * scale * Math.cos(phi),
          radius * scale * Math.sin(phi)
        );
      }
    }
    // A dome is extra rows running past the end while the section shrinks.
    function dome(angle, direction, fromTip) {
      for (let n = 0; n < DOME_ROWS; n += 1) {
        const step = fromTip ? DOME_ROWS - n : n + 1;
        const bend = (step / (DOME_ROWS + 1)) * (Math.PI / 2);
        row(
          angle + (direction * radius * Math.sin(bend)) / center,
          Math.cos(bend)
        );
      }
    }
    const end = Math.PI + sweep;
    if (partial) dome(Math.PI, -1, true);
    for (let i = 0; i < segments + (closed ? 0 : 1); i += 1) {
      row(Math.PI + (i / segments) * sweep, 1);
    }
    if (partial) dome(end, 1, false);

    const rows = (positions.length / 3 - first) / sides;
    for (let i = 0; i < rows - (closed ? 0 : 1); i += 1) {
      const here = first + i * sides;
      const next = first + ((i + 1) % rows) * sides;
      for (let j = 0; j < sides; j += 1) {
        const k = (j + 1) % sides;
        indices.push(
          here + j,
          next + j,
          next + k,
          here + j,
          next + k,
          here + k
        );
      }
    }
    if (!closed) {
      const last = first + (rows - 1) * sides;
      const cap = positions.length / 3;
      const reach = partial ? radius / center : 0;
      point(Math.PI - reach, 0, 0);
      point(end + reach, 0, 0);
      for (let j = 0; j < sides; j += 1) {
        const k = (j + 1) % sides;
        indices.push(cap, first + j, first + k, cap + 1, last + k, last + j);
      }
    }
    geometry.addGroup(start, indices.length - start, band);
  });
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}
