import { If, Loop, float, smoothstep, uniform, uniformArray } from 'three/tsl';
import { Vector4 } from 'three/webgpu';

export function createBrush() {
  const lines = Array.from({ length: 64 }, () => new Vector4());
  const radii = Array(64).fill(0);
  const count = uniform(0, 'int');
  const segments = uniformArray(lines);
  const widths = uniformArray(radii, 'float');
  function draw(strokes, apply) {
    for (let start = 0; start < strokes.length; start += lines.length) {
      count.value = Math.min(lines.length, strokes.length - start);
      for (let i = 0; i < count.value; i += 1) {
        const { x0, y0, x1, y1, radius } = strokes[start + i];
        lines[i].set(x0, y0, x1, y1);
        radii[i] = radius;
      }
      apply();
    }
    count.value = 0;
  }
  return { count, segments, widths, draw };
}

export function brushHit(at, u) {
  const { count, segments, widths } = u.brush;
  const hit = float(0).toVar();
  const capsule = (segment, radius) => {
    const line = segment.zw.sub(segment.xy);
    const local = at.sub(segment.xy);
    const t = local.dot(line).div(line.dot(line).max(0.000001)).saturate();
    const distance = local.sub(line.mul(t)).length();
    return smoothstep(radius.mul(0.6), radius, distance).oneMinus();
  };
  If(u.paint.greaterThan(0), () => {
    If(count.greaterThan(0), () => {
      Loop(count, ({ i }) => {
        hit.assign(hit.max(capsule(segments.element(i), widths.element(i))));
      });
    }).Else(() => {
      hit.assign(capsule(u.picked ? u.picked.element(0) : u.stroke, u.radius));
    });
  });
  return hit;
}

export function scrapeProfile(at, u) {
  const { count, segments, widths } = u.brush;
  const cut = float(0).toVar();
  const berm = float(0).toVar();
  const evalSeg = (segment, radius) => {
    const line = segment.zw.sub(segment.xy);
    const local = at.sub(segment.xy);
    const t = local.dot(line).div(line.dot(line).max(0.000001)).saturate();
    const distance = local.sub(line.mul(t)).length();
    const segCut = smoothstep(radius.mul(0.76), radius, distance).oneMinus();
    const segBerm = smoothstep(
      radius.mul(0.84),
      radius.mul(1.12),
      distance
    ).mul(smoothstep(radius.mul(1.52), radius.mul(1.12), distance));
    cut.assign(cut.max(segCut));
    berm.assign(berm.max(segBerm));
  };
  If(u.paint.greaterThan(0).and(u.tool.equal(5)), () => {
    If(count.greaterThan(0), () => {
      Loop(count, ({ i }) => {
        evalSeg(segments.element(i), widths.element(i));
      });
    }).Else(() => {
      evalSeg(u.picked ? u.picked.element(0) : u.stroke, u.radius);
    });
  });
  return { cut, berm: berm.mul(cut.oneMinus()) };
}
