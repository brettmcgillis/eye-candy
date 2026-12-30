import {
  Fn,
  If,
  Loop,
  clamp,
  exp,
  float,
  instanceIndex,
  int,
  max,
  storage,
  vec3,
  vec4,
} from 'three/tsl';

const INV_TWO_PI = 1 / (Math.PI * 2);
const REACH = 3;

// The display's light field, one per cascade cell: free cells show mean
// radiance fluence / 2pi; solid ones take a gaussian mean of the free cells
// around them, so the compose can filter one continuous field and a crisp
// shape edge never lands on a cell that has no light of its own.
export default function buildFillKernel({
  N,
  fluenceAttr,
  lightAttr,
  sceneAttr,
}) {
  const scene = storage(sceneAttr, 'vec4', N * N).toReadOnly();
  const fluence = storage(fluenceAttr, 'vec4', N * N).toReadOnly();
  const light = storage(lightAttr, 'vec4', N * N);

  return Fn(() => {
    const i = int(instanceIndex);
    const x = i.div(N);
    const y = i.mod(N);
    const value = vec4(fluence.element(i).xyz.mul(INV_TWO_PI), 1).toVar();

    If(scene.element(i).w.greaterThanEqual(0.999), () => {
      const sum = vec3(0).toVar();
      const weight = float(0).toVar();
      Loop(
        { end: REACH + 1, name: 'fx', start: -REACH, type: 'int' },
        ({ fx }) => {
          Loop(
            { end: REACH + 1, name: 'fy', start: -REACH, type: 'int' },
            ({ fy }) => {
              const cx = clamp(x.add(fx), 0, N - 1);
              const cy = clamp(y.add(fy), 0, N - 1);
              const j = cx.mul(N).add(cy);
              const open = float(scene.element(j).w.lessThan(0.999));
              const d2 = float(fx.mul(fx).add(fy.mul(fy)));
              const w = exp(d2.mul(-0.35)).mul(open);
              sum.addAssign(fluence.element(j).xyz.mul(w));
              weight.addAssign(w);
            }
          );
        }
      );
      value.assign(
        vec4(sum.div(max(weight, 1e-6)).mul(INV_TWO_PI), weight.min(1))
      );
    });

    light.element(i).assign(value);
  })().compute(N * N);
}
