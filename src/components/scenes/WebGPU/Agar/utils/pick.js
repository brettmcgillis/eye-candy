import { Break, Fn, If, Loop, float, texture, vec4 } from 'three/tsl';

export default function createPicker(surface, u) {
  return Fn(() => {
    const hit = u.stroke.zw.toVar();
    const { slope } = u;
    If(u.tool.notEqual(6), () => {
      Loop(52, ({ i }) => {
        const y = float(0.65).sub(float(i).mul(0.015));
        const point = u.stroke.zw.add(slope.mul(y));
        const h = texture(surface, point).level(0).x;
        If(y.lessThanEqual(h), () => {
          hit.assign(point);
          Break();
        });
      });
    });
    const previous = u.picked.element(0).zw;
    const start = u.begin.greaterThan(0).select(hit, previous);
    u.picked.element(0).assign(vec4(start, hit));
  })().compute(1);
}
