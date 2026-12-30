export const MAX_SHAPES = 1024;
export const FLOATS_PER_SHAPE = 12;

const DISC = 0;
const BOX = 1;
const ARC = 2;
const BLACK = [0, 0, 0];

// Field units, y up, origin at the middle of the screen. Each shape is three
// vec4s: (x, y, a, b) (angle, kind, opacity, c) (r, g, b, 0). Later shapes
// paint over earlier ones.
export default function createShapeList() {
  const data = new Float32Array(MAX_SHAPES * FLOATS_PER_SHAPE);
  let count = 0;

  function push(kind, x, y, a, b, angle, c, emit, opacity) {
    if (count >= MAX_SHAPES) return;
    const o = count * FLOATS_PER_SHAPE;
    const e = emit ?? BLACK;
    data[o] = x;
    data[o + 1] = y;
    data[o + 2] = a;
    data[o + 3] = b;
    data[o + 4] = angle;
    data[o + 5] = kind;
    data[o + 6] = opacity;
    data[o + 7] = c;
    data.set([e[0], e[1], e[2], 0], o + 8);
    count += 1;
  }

  return {
    data,
    get count() {
      return count;
    },
    reset() {
      count = 0;
    },
    disc(x, y, radius, { emit, opacity = 1 } = {}) {
      push(DISC, x, y, radius, 0, 0, 0, emit, opacity);
    },
    box(x, y, halfW, halfH, angle = 0, { emit, opacity = 1, round = 0 } = {}) {
      push(BOX, x, y, halfW, halfH, angle, round, emit, opacity);
    },
    segment(x0, y0, x1, y1, halfWidth, options) {
      const dx = x1 - x0;
      const dy = y1 - y0;
      const half = Math.hypot(dx, dy) / 2;
      this.box(
        (x0 + x1) / 2,
        (y0 + y1) / 2,
        half,
        halfWidth,
        Math.atan2(dy, dx),
        options
      );
    },
    arc(x, y, radius, halfWidth, angle, halfSpan, { emit, opacity = 1 } = {}) {
      push(ARC, x, y, radius, halfWidth, angle, halfSpan, emit, opacity);
    },
  };
}
