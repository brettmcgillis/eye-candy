/* eslint-disable import/no-extraneous-dependencies, no-await-in-loop, no-console, no-param-reassign */
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { parseArgs } from 'node:util';
import sharp from 'sharp';

import {
  createHeadlessRenderer,
  loadThree,
  setClock,
  stubCanvas,
} from './lib/headlessWebgpu.mjs';
import loadModules from './lib/loadModules.mjs';

const { values: args } = parseArgs({
  options: {
    cam: { type: 'string' },
    height: { default: '720', type: 'string' },
    out: { default: 'tmp/agar-stills', type: 'string' },
    presets: {
      default: 'Natural History,Amber Rain,Stillwater,Under Glass',
      type: 'string',
    },
    steps: { default: '60', type: 'string' },
    tag: { default: 'still', type: 'string' },
    target: { type: 'string' },
    width: { default: '1280', type: 'string' },
  },
});

const width = Number(args.width);
const height = Number(args.height);
const steps = Number(args.steps);
const outDir = path.resolve(args.out);
await mkdir(outDir, { recursive: true });

const { THREE } = await loadThree();

const SCENE = '/src/components/scenes/WebGPU/Agar';
const ENTRIES = {
  agarBed: `${SCENE}/components/AgarBed.jsx`,
  colonyLayers: `${SCENE}/components/ColonyLayers.jsx`,
  dishStage: `${SCENE}/components/DishStage.jsx`,
  guttation: `${SCENE}/components/GuttationDroplets.jsx`,
  lighting: `${SCENE}/utils/lighting.js`,
  lightingRig: '/src/modules/lightingRig/index.js',
  macroLens: `${SCENE}/components/MacroLens.jsx`,
  presets: `${SCENE}/presets/presets.js`,
  renderStage: '/src/modules/renderStage/index.js',
  sporophores: `${SCENE}/components/Sporophores.jsx`,
  submerged: `${SCENE}/components/Submerged.jsx`,
  useCultureSim: `${SCENE}/hooks/useCultureSim.js`,
};

const loaded = await loadModules(Object.values(ENTRIES), {
  noExternal: ['@react-three/fiber'],
});

const React = (await import('react')).default;
const { PRESETS } = loaded[ENTRIES.presets];
const LIGHTING = loaded[ENTRIES.lighting].default;
const AgarBed = loaded[ENTRIES.agarBed].default;
const ColonyLayers = loaded[ENTRIES.colonyLayers].default;
const DishStage = loaded[ENTRIES.dishStage].default;
const GuttationDroplets = loaded[ENTRIES.guttation].default;
const MacroLens = loaded[ENTRIES.macroLens].default;
const Sporophores = loaded[ENTRIES.sporophores].default;
const Submerged = loaded[ENTRIES.submerged].default;
const useCultureSim = loaded[ENTRIES.useCultureSim].default;
const { buildSceneLightingRuntimeConfig, createSceneLights } =
  loaded[ENTRIES.lightingRig];
const { createStageRoot } = loaded[ENTRIES.renderStage];

const focalPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.19);
const ray = new THREE.Raycaster();
function focusAt(ndc, camera) {
  ray.setFromCamera(ndc, camera);
  return ray.ray.intersectPlane(focalPlane, new THREE.Vector3());
}

function AgarHeadlessStage({ config }) {
  const sim = useCultureSim(config, false);
  const under = config.film === 'Submerged';
  const fieldKey = `${config.resolution}-${config.macro}-${config.volume}-${config.branching}`;
  const lights = React.useMemo(
    () =>
      createSceneLights(
        buildSceneLightingRuntimeConfig({
          controls: config,
          lighting: LIGHTING,
        })
      ),
    [config]
  );

  React.useEffect(
    () => () => {
      lights.traverse((l) => l.isLight && l.dispose?.());
    },
    [lights]
  );

  const postEnabled = !!config.postEnabled;

  return React.createElement(
    React.Fragment,
    null,
    React.createElement('primitive', { object: lights }),
    React.createElement(DishStage, {
      gel: config.gel,
      macro: !!sim.macro,
      tableColor: config.tableColor,
      under,
      volume: !!sim.immersion,
    }),
    React.createElement(AgarBed, {
      key: `bed-${fieldKey}-${under}`,
      sim,
      under,
    }),
    React.createElement(ColonyLayers, {
      key: `layers-${fieldKey}-${under}`,
      sim,
      under,
    }),
    sim.cinema && React.createElement(Sporophores, { sim, under }),
    React.createElement(GuttationDroplets, {
      key: `dew-${fieldKey}`,
      sim,
    }),
    under && React.createElement(Submerged, { sim }),
    sim.cinema &&
      (under || postEnabled) &&
      React.createElement(MacroLens, { config, focusAt, sim, under })
  );
}

const headless = await createHeadlessRenderer({
  configure(renderer, T) {
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFSoftShadowMap;
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;
  },
  height,
  width,
});

const { renderer, target } = headless;
renderer.setOutputRenderTarget(target);

const stageRoot = await createStageRoot({
  Stage: AgarHeadlessStage,
  canvas: stubCanvas(width, height),
  height,
  pixelRatio: 1,
  renderer,
  width,
});

// eslint-disable-next-line no-underscore-dangle
const { nodeFrame } = renderer._nodes;

function slug(name) {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

const presetList = args.presets.split(',').map((s) => s.trim());

for (let idx = 0; idx < presetList.length; idx += 1) {
  const name = presetList[idx];
  const preset = PRESETS[name];
  if (!preset) throw new Error(`Unknown preset: ${name}`);

  const config = {
    ...preset,
    post: { enabled: preset.postEnabled },
    revision: idx + 1,
  };

  await stageRoot.mount({ config });
  await stageRoot.flush();

  const { camera } = stageRoot;
  camera.fov = config.orbitDesktopFov;
  camera.aspect = width / height;
  camera.near = 0.05;
  camera.far = 120;
  if (args.cam) {
    camera.position.set(...args.cam.split(',').map(Number));
  } else {
    camera.position.set(
      config.orbitDesktopPosition.x,
      config.orbitDesktopPosition.y,
      config.orbitDesktopPosition.z
    );
  }
  if (args.target) {
    camera.lookAt(...args.target.split(',').map(Number));
  } else {
    camera.lookAt(
      config.orbitDesktopTarget.x,
      config.orbitDesktopTarget.y,
      config.orbitDesktopTarget.z
    );
  }
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld(true);

  const dt = 1 / 20;
  let t = 0;
  for (let i = 0; i < steps; i += 1) {
    t += dt;
    setClock(t);
    nodeFrame.deltaTime = dt;
    nodeFrame.time = t;
    stageRoot.step(t);
  }
  const frame = await headless.readFrame(() => {
    t += dt;
    setClock(t);
    nodeFrame.deltaTime = dt;
    nodeFrame.time = t;
    stageRoot.step(t);
  });

  const outPath = path.join(outDir, `${slug(name)}-${args.tag}.png`);
  await sharp(frame.data, { raw: { channels: 4, height, width } })
    .png()
    .toFile(outPath);
  console.log(`rendered: ${outPath}`);
}

headless.dispose();
process.exit(0);
