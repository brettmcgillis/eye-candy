/* eslint-disable camelcase */
import {
  Fn,
  If,
  Loop,
  clamp,
  exp,
  float,
  instanceIndex,
  int,
  ivec2,
  max,
  mx_fractal_noise_float,
  mx_fractal_noise_vec2,
  select,
  smoothstep,
  storage,
  textureLoad,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';

const INV_TWO_PI = 1 / (Math.PI * 2);
const BOUNCE_REACH = 2;

function smokeDensity(p, u) {
  const q = p.mul(u.fogScale);
  const z = u.phase.mul(u.fogSpeed);
  const warp = mx_fractal_noise_vec2(vec3(q, z.mul(0.15)), 3);
  const n = mx_fractal_noise_float(vec3(q.add(warp.mul(1.6)), z.mul(0.1)), 4);
  const cover = u.fogCover.oneMinus();
  return smoothstep(cover.sub(0.12), cover.add(0.12), n.mul(0.5).add(0.5));
}

// Mean radiance last frame around a cell, over the cells that saw any light.
// Reads fluence, not the scene, which other threads are rewriting.
function litNeighbourhood(fluence, x, y, N) {
  const sum = vec3(0).toVar();
  const count = float(0).toVar();
  Loop(
    { end: BOUNCE_REACH + 1, name: 'bx', start: -BOUNCE_REACH, type: 'int' },
    ({ bx }) => {
      Loop(
        {
          end: BOUNCE_REACH + 1,
          name: 'by',
          start: -BOUNCE_REACH,
          type: 'int',
        },
        ({ by }) => {
          const cx = clamp(x.add(bx), 0, N - 1);
          const cy = clamp(y.add(by), 0, N - 1);
          const f = fluence.element(cx.mul(N).add(cy));
          const seen = float(f.w.greaterThan(1e-6));
          sum.addAssign(f.xyz.mul(seen));
          count.addAssign(seen);
        }
      );
    }
  );
  return sum.div(max(count, 1)).mul(INV_TWO_PI);
}

// One thread per cascade pixel, written as the cascade's scene: world
// [x * N + y], y up, (source radiance rgb, opacity). The shapes arrive
// already blended in `shapesTexture`; the medium goes under them, and
// scattering media and bouncing surfaces re-emit last frame's light, so each
// frame adds a bounce.
export default function buildSceneKernel({
  N,
  fluenceAttr,
  sceneAttr,
  shapesTexture,
  u,
}) {
  const scene = storage(sceneAttr, 'vec4', N * N);
  const fluence = storage(fluenceAttr, 'vec4', N * N).toReadOnly();

  return Fn(() => {
    const i = int(instanceIndex);
    const x = i.div(N);
    const y = i.mod(N);
    const p = vec2(float(x), float(y)).add(0.5).div(N).sub(0.5).mul(u.span);
    const px = u.span.div(N);

    const shape = textureLoad(shapesTexture, ivec2(x, int(N - 1).sub(y)));
    const alpha = shape.w.toVar();
    const light = shape.xyz.toVar();

    If(u.fogMode.greaterThan(0), () => {
      const density = float(1).toVar();
      If(u.fogMode.equal(2), () => {
        density.assign(smokeDensity(p, u));
      });
      const fog = exp(u.fogDensity.mul(density).mul(px).negate()).oneMinus();
      const scattered = fluence
        .element(i)
        .xyz.mul(INV_TWO_PI)
        .mul(u.fogScatter);
      const under = alpha.oneMinus().mul(fog);
      light.addAssign(u.fogColor.mul(scattered.add(u.fogGlow)).mul(under));
      alpha.addAssign(under);
    });

    const source = light.div(max(alpha, 1e-6)).toVar();
    const solid = alpha.greaterThanEqual(0.999);
    const dark = solid.and(
      max(source.x, max(source.y, source.z)).lessThan(1e-4)
    );

    If(u.bounceLight.greaterThan(0).and(dark), () => {
      source.assign(litNeighbourhood(fluence, x, y, N).mul(u.bounceLight));
    });

    scene.element(i).assign(vec4(source, select(solid, float(1), alpha)));
  })().compute(N * N);
}
