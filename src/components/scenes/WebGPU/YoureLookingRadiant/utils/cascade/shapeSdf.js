import { abs, atan, cos, length, max, min, select, sin, vec2 } from 'three/tsl';

// Signed distance from p to a shape (field units). s0 = (x, y, a, b),
// s1 = (angle, kind, opacity, c); see shapeList.
export function shapeDistance(p, s0, s1) {
  const q = p.sub(s0.xy);
  const ca = cos(s1.x);
  const sa = sin(s1.x);
  const r = vec2(q.x.mul(ca).add(q.y.mul(sa)), q.y.mul(ca).sub(q.x.mul(sa)));

  const disc = length(q).sub(s0.z);

  const edge = abs(r).sub(s0.zw);
  const box = length(max(edge, 0))
    .add(min(max(edge.x, edge.y), 0))
    .sub(s1.w);

  const ring = abs(length(r).sub(s0.z)).sub(s0.w);
  const cap = vec2(cos(s1.w), sin(s1.w).mul(select(r.y.lessThan(0), -1, 1)));
  const end = length(r.sub(cap.mul(s0.z))).sub(s0.w);
  const arc = select(abs(atan(r.y, r.x)).lessThanEqual(s1.w), ring, end);

  return select(s1.y.lessThan(0.5), disc, select(s1.y.lessThan(1.5), box, arc));
}

// Half-extent of an axis-aligned box that holds the shape.
export function shapeBound(s0, s1) {
  const ca = abs(cos(s1.x));
  const sa = abs(sin(s1.x));
  const box = vec2(
    s0.z.mul(ca).add(s0.w.mul(sa)),
    s0.z.mul(sa).add(s0.w.mul(ca))
  ).add(s1.w);
  const ring = vec2(s0.z.add(s0.w));
  return select(
    s1.y.lessThan(0.5),
    vec2(s0.z),
    select(s1.y.lessThan(1.5), box, ring)
  );
}
