/* eslint-disable no-await-in-loop, no-param-reassign, no-restricted-syntax, no-console, import/no-extraneous-dependencies */
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

import { parseArgs } from './lib/cliArgs.mjs';
import {
  createHeadlessRenderer,
  loadThree,
  setClock,
} from './lib/headlessWebgpu.mjs';
import loadModules from './lib/loadModules.mjs';

// Headless stills of You're Looking Radiant's Radiance Cascades mode, rendered
// through the scene's own pipeline factory and frame step. Usage:
//   node scripts/youre-looking-radiant-still.mjs --presets "Peg Board,Blast"
//     [--times 0,3] [--width 960] [--height 600] [--out dir] [--warm 24]
//     [--set key=value,key=value]   overrides on top of each preset
const args = parseArgs(process.argv.slice(2));
const width = Number(args.width ?? 960);
const height = Number(args.height ?? 600);
const outDir = path.resolve(args.out ?? 'tmp/youre-looking-radiant');
const times = String(args.times ?? '2')
  .split(',')
  .map(Number);
const STEP = 1 / 30;
const warm = Number(args.warm ?? 24);

const overrides = Object.fromEntries(
  String(args.set ?? '')
    .split(',')
    .filter(Boolean)
    .map((pair) => {
      const [key, raw] = pair.split('=');
      const n = Number(raw);
      let value = Number.isNaN(n) ? raw : n;
      if (raw === 'true') value = true;
      if (raw === 'false') value = false;
      return [key, value];
    })
);

const SCENE = '/src/components/scenes/WebGPU/YoureLookingRadiant';
const entries = {
  pipeline: `${SCENE}/utils/cascade/createCascadePipeline.js`,
  presets: `${SCENE}/presets/presets.js`,
  sceneTSL: `${SCENE}/utils/sceneTSL.js`,
  stage: `${SCENE}/utils/createRefractStage.js`,
  step: `${SCENE}/utils/cascade/stepCascade.js`,
  swarm: '/src/modules/radiantSwarm/index.js',
};

const { THREE } = await loadThree();
const loaded = await loadModules(Object.values(entries));
const mod = (key) => loaded[entries[key]];
const { PRESETS } = mod('presets');
const { buildPalette, createSwarm } = mod('swarm');
const { MAX_BODIES } = mod('sceneTSL');
const presetNames = String(
  args.presets ?? Object.keys(PRESETS).join(',')
).split(',');

await mkdir(outDir, { recursive: true });
// The renderer as the live canvas has it: R3F's sRGB output with the cascade
// mode's tone mapping off, through three's framebuffer target and output pass.
const headless = await createHeadlessRenderer({
  configure: (r) => {
    r.toneMapping = THREE.NoToneMapping;
    r.outputColorSpace = THREE.SRGBColorSpace;
  },
  height,
  width,
});
const { renderer } = headless;
renderer.setOutputRenderTarget(headless.target);
const camera = new THREE.OrthographicCamera(0, width, 0, height, -1e4, 1e4);
camera.position.z = 100;

for (const name of presetNames) {
  const preset = PRESETS[name];
  if (!preset) throw new Error(`no preset named ${name}`);
  const config = { ...preset, ...overrides, lightingMode: 'cascades' };
  const palette = buildPalette(config);
  const swarm = createSwarm({
    aspect: width / height,
    count: Math.min(config.particleCount, MAX_BODIES),
    seed: config.seed,
  });
  const pipeline = mod('pipeline').default({
    N: Number(config.cascadeResolution),
    tent: config.cascadeTent,
  });
  const stage = mod('stage').default();
  stage.litTarget.setSize(width, height);

  const scene = new THREE.Scene();
  const quad = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    pipeline.composeMaterial
  );
  quad.frustumCulled = false;
  quad.position.set(width / 2, height / 2, -1);
  quad.scale.set(width, height, 1);
  scene.add(quad);

  let clock = 0;
  for (const at of times) {
    while (clock < at - 1e-6) {
      swarm.step(STEP, clock, { ...config, pointerX: -10, pointerY: -10 });
      clock += STEP;
    }
    setClock(at);
    let frame;
    for (let pass = 0; pass < warm; pass += 1) {
      frame = await headless.readFrame(() => {
        renderer.setRenderTarget(null);
        const refractors = mod('step').default({
          config,
          height,
          palette,
          pipeline,
          renderer,
          stage,
          swarm,
          time: at,
          width,
        });
        if (refractors === 0) {
          renderer.render(scene, camera);
          return;
        }
        renderer.setRenderTarget(stage.litTarget);
        renderer.render(scene, camera);
        renderer.setRenderTarget(null);
        renderer.render(stage.passScene, stage.refractCamera);
      });
    }
    const file = path.join(
      outDir,
      `${name.replace(/[^a-z0-9]+/giu, '-').toLowerCase()}-${at}s.png`
    );
    await sharp(frame.data, { raw: { channels: 4, height, width } })
      .png()
      .toFile(file);
    console.log(`${file}  shapes=${pipeline.shapes.count}`);
  }
  pipeline.dispose();
}

headless.dispose();
process.exit(0);
