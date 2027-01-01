import { instancedArray, uniform, uniformArray } from 'three/tsl';
import { Color, HalfFloatType, Vector2, Vector4 } from 'three/webgpu';

import createFieldTexture from '@utils/storageField';

import { createBrush } from './brush';
import diffusion from './diffusion';
import mycelium from './mycelium';
import createPicker from './pick';
import createAgents from './plasmodium';
import { clearPass, growthPass, seedPass } from './simShaders';
import startCulture from './startCulture';
import topography from './topography';

export default function createCulture(
  n,
  macro,
  volume,
  branching,
  cinema = false
) {
  const make = () => {
    const map = createFieldTexture(n, n);
    map.type = HalfFloatType;
    return map;
  };
  const a = [make(), make(), make()];
  const b = [make(), make(), make()];
  const points = make();
  const surface = macro ? make() : null;
  const diffusionMap = volume ? diffusion(a[0], a[1]) : null;
  const immersion = diffusionMap?.field;
  const shape = macro ? topography(n, a, surface, immersion, cinema) : null;
  const refresh = volume ? [...diffusionMap.passes, shape] : shape;
  let dirty = false;
  const seeds = Array.from({ length: 72 }, () => new Vector4());
  const u = {
    clock: uniform(0),
    cinema,
    lifecycle: uniform(0),
    bolts: uniform(0),
    boltGrowth: uniform(0),
    brush: createBrush(),
    count: uniform(0, 'int'),
    seeds: uniformArray(seeds),
    seed: uniform(0),
    advance: uniform(0),
    paint: uniform(0),
    tool: uniform(0),
    radius: uniform(0),
    stroke: uniform(new Vector4()),
    picked: macro ? instancedArray(1, 'vec4') : null,
    slope: uniform(new Vector2()),
    begin: uniform(0),
    inhibition: uniform(1),
    scraped: uniform(0),
    active: uniform(1),
    replace: uniform(1),
    tick: uniform(0),
    tint: uniform(new Color()),
    fuzz: uniform(1),
    dew: uniform(1),
    extinction: uniform(1),
    scatter: uniform(1),
    ior: uniform(1.345),
  };
  const picker = macro ? createPicker(surface, u) : null;
  const empty = clearPass(n, a);
  const init = seedPass(n, a, u, macro);
  const { clear, scatter, move } = createAgents(n, points, u);
  const network = volume && branching ? mycelium(n, u, a, b) : null;
  const threads = network?.field;
  const first = growthPass(n, a, b, points, u, macro, threads);
  const second = growthPass(n, b, a, points, u, macro, threads);
  const moveA = move(a);
  const moveB = move(b);
  const advance = (slime) =>
    [
      ...(slime ? [clear, moveA] : []),
      network?.first,
      first,
      ...(slime ? [clear, moveB] : []),
      network?.second,
      second,
      network?.resolve,
    ].filter(Boolean);
  const pair = advance(true);
  const edit = advance(false);
  const blockers = [];
  let revision = 0;
  let elapsed = 0;

  let slime = false;
  const starter = startCulture(n, a, u, seeds, empty, init, scatter);
  function reset(gl, seed, layout, blank = false, patternOptions = null) {
    u.clock.value = 0;
    elapsed = 0;
    slime = starter.reset(gl, seed, layout, blank, patternOptions);
    network?.init(gl, blank || layout === 'spores');
    if (!blank && (layout === 'gold' || layout === 'shallows')) {
      u.advance.value = 1;
      for (let i = 0; i < (layout === 'gold' ? 12 : 16); i += 1) {
        u.tick.value += 1;
        gl.compute(pair);
      }
    }
    gl.compute(clear);
    blockers.length = 0;
    dirty = true;
    revision += 1;
  }
  function paintSegments(gl, tool, strokes) {
    u.tool.value = tool;
    u.advance.value = 0;
    u.brush.draw(strokes, () => {
      u.paint.value = 1;
      if (network && tool === 5) gl.compute(network.cut);
      gl.compute(first);
      u.paint.value = 0;
      gl.compute(second);
      dirty = true;
    });
  }
  function paint(gl, tool, x, y, tx, ty, size, direction, begin) {
    const radius = tool === 6 ? 0.019 : size;
    if (tool === 6) {
      if (
        blockers.length >= 64 ||
        blockers.some(([px, py]) => Math.hypot(px - tx, py - ty) < 0.038)
      )
        return;
      blockers.push([tx, ty]);
      revision += 1;
    }
    u.stroke.value.set(x, y, tx, ty);
    u.radius.value = radius;
    u.tool.value = tool;
    u.advance.value = 0;
    u.paint.value = 1;
    if (picker) {
      u.begin.value = Number(begin);
      u.slope.value
        .set(direction.x, -direction.z)
        .divideScalar(6 * direction.y);
      gl.compute(picker);
    }
    if (tool === 4) {
      u.active.value = 1;
      u.replace.value = slime ? 0.12 : 1;
      gl.compute(scatter);
      slime = true;
    }
    if (network && (tool === 5 || tool === 6)) gl.compute(network.cut);
    gl.compute(first);
    u.paint.value = 0;
    gl.compute(second);
    dirty = true;
  }
  function configure(config) {
    u.inhibition.value = config.inhibition;
    u.tint.value.set(config.gel);
    u.dew.value = config.dew;
    u.extinction.value = config.extinction;
    u.scatter.value = config.scatter;
    u.ior.value = config.ior;
    u.fuzz.value = config.fuzz;
  }
  function step(gl, dt, speed) {
    if (speed > 0) u.clock.value += Math.min(dt, 0.1);
    elapsed = Math.min(3, elapsed + Math.min(dt, 0.1) * speed * 5);
    u.advance.value = 1;
    while (elapsed >= 1) {
      u.tick.value += 1;
      gl.compute(slime ? pair : edit);
      elapsed -= 1;
      dirty = true;
    }
    if (dirty && refresh) gl.compute(refresh);
    dirty = false;
  }
  return {
    cinema,
    surface,
    immersion,
    threads,
    bed: a[1],
    mass: a[0],
    n,
    macro,
    u,
    blockers,
    get revision() {
      return revision;
    },
    paint,
    paintSegments,
    configure,
    reset,
    step,
    dispose() {
      starter.dispose();
      network?.dispose();
      diffusionMap?.dispose();
      picker?.dispose();
      surface?.dispose();
      shape?.dispose();
      [
        ...a,
        ...b,
        points,
        empty,
        init,
        scatter,
        clear,
        moveA,
        moveB,
        first,
        second,
      ].forEach((item) => item.dispose());
    },
  };
}
