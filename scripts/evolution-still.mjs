/* eslint-disable no-await-in-loop, no-restricted-syntax, max-classes-per-file, no-console, no-underscore-dangle, no-param-reassign, import/no-extraneous-dependencies */
import { mkdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { createServer } from 'vite';

import { parseArgs } from './lib/cliArgs.mjs';
import {
  createHeadlessRenderer,
  loadThree,
  setClock,
  stubCanvas,
} from './lib/headlessWebgpu.mjs';
import { REPO_ROOT } from './lib/loadModules.mjs';

const args = parseArgs(process.argv.slice(2));
const width = Number(args.width ?? 960);
const height = Number(args.height ?? 540);
const outDir = path.resolve(args.out ?? 'tmp/evolution-stills');
const presetNames = String(args.presets ?? 'First Steps,Two on Two').split(',');
const seconds = Number(args.seconds ?? 4);

const SCENE = '/src/components/scenes/WebGPU/Evolution';
const STUBS = {
  '\0evo-leva': `export const folder = (s) => s; export const button = () => ({});
    export const useControls = () => ({}); export const levaStore = { getData: () => ({}) };`,
  '\0evo-rig': `export const CameraRig = () => null; export const useSceneCameraControls = () => ({});
    export const getCameraControlsKey = () => '';`,
  '\0evo-overlay': 'export default function OverlayPortal() { return null; }',
};

const workerSelf = { target: null };
globalThis.__evoSelf = {
  postMessage: (data) => workerSelf.target?.deliver(data),
};

const { THREE } = await loadThree();

const aliases = Object.entries(
  JSON.parse(await readFile(path.join(REPO_ROOT, 'jsconfig.json'), 'utf8'))
    .compilerOptions.paths
)
  .filter(([alias]) => !alias.endsWith('/*'))
  .map(([find, [target]]) => ({
    find: new RegExp(`^${find}(?=/|$)`, 'u'),
    replacement: path.join(REPO_ROOT, target),
  }));

const server = await createServer({
  appType: 'custom',
  configFile: false,
  logLevel: 'error',
  optimizeDeps: { noDiscovery: true },
  root: REPO_ROOT,
  resolve: { alias: aliases },
  plugins: [
    {
      name: 'evo-stubs',
      enforce: 'pre',
      resolveId(id) {
        if (id === 'leva') return '\0evo-leva';
        if (id === '@modules/cameraRig') return '\0evo-rig';
        if (id.endsWith('overlay/components/OverlayPortal')) {
          return '\0evo-overlay';
        }
        return null;
      },
      load: (id) => STUBS[id] ?? null,
      transform(code, id) {
        if (id.endsWith('/Evolution/hooks/useSceneControls.js')) {
          return 'export default function useSceneControls() { return globalThis.__evoConfig; }';
        }
        if (id.endsWith('/Evolution/utils/sim.worker.js')) {
          return `const __self = globalThis.__evoSelf;\n${code
            .replaceAll('globalThis.', '__self.')
            .replace(
              'setInterval(tick, TICK_MS);',
              '__self.state = state; __self.frame = frame;'
            )}`;
        }
        return null;
      },
    },
  ],
  server: { middlewareMode: true, hmr: false, ws: false },
  ssr: {
    noExternal: [
      '@react-three/fiber',
      '@react-three/drei',
      'detect-gpu',
      'react-dropzone',
    ],
  },
});

const load = (file) => server.ssrLoadModule(file);
const simModule = `${SCENE}/utils/sim.worker.js`;
const stageMod = await load('/src/modules/renderStage/createStageRoot.jsx');
const sceneMod = await load(`${SCENE}/Evolution.jsx`);
const { PRESETS } = await load(`${SCENE}/presets/presets.js`);
const LIGHTING = (await load(`${SCENE}/utils/lighting.js`)).default;
const { buildSceneLightingRuntimeConfig } = await load(
  '/src/modules/lightingRig/sceneLightingUtils.js'
);
const { stepMatch } = await load('/src/modules/evolution/index.js');
await load(simModule);

globalThis.Worker = class HeadlessWorker {
  constructor(url) {
    this.sim = String(url).includes('sim.worker');
    if (this.sim) workerSelf.target = this;
  }

  deliver(data) {
    if (workerSelf.target === this) this.onmessage?.({ data });
  }

  postMessage(data) {
    if (this.sim && workerSelf.target === this) {
      globalThis.__evoSelf.onmessage({ data });
    }
  }

  terminate() {
    if (workerSelf.target === this) workerSelf.target = null;
  }
};

globalThis.document = {
  createElement: () => ({ style: {}, appendChild() {} }),
  addEventListener() {},
  removeEventListener() {},
  body: { appendChild() {} },
};
globalThis.window ??= globalThis;
globalThis.location ??= { hostname: 'headless', search: '' };
globalThis.addEventListener ??= () => {};
globalThis.removeEventListener ??= () => {};
globalThis.matchMedia ??= () => ({ matches: false, addEventListener() {} });

const headless = await createHeadlessRenderer({
  width,
  height,
  configure: (r) => {
    r.shadowMap.enabled = true;
    r.toneMapping = THREE.ACESFilmicToneMapping;
  },
});
const { renderer, target } = headless;
renderer.setOutputRenderTarget(target);

const stage = await stageMod.default({
  Stage: sceneMod.default,
  canvas: stubCanvas(width, height),
  height,
  pixelRatio: 1,
  renderer,
  width,
});

const tick = () =>
  new Promise((r) => {
    setTimeout(r, 0);
  });
await mkdir(outDir, { recursive: true });

for (const name of presetNames) {
  const preset = PRESETS[name];
  globalThis.__evoConfig = {
    ...preset,
    actionsRef: { current: {} },
    camera: {},
    lighting: buildSceneLightingRuntimeConfig({
      controls: preset,
      lighting: LIGHTING,
    }),
    paused: true,
  };
  await stage.mount({});
  for (let i = 0; i < 60; i += 1) {
    await stage.flush();
    await tick();
  }
  const sim = globalThis.__evoSelf;
  const steps = Math.round(seconds / sim.state.match.world.h);
  const started = performance.now();
  for (let s = 0; s < steps; s += 1) stepMatch(sim.state.match);
  const msPerStep = (performance.now() - started) / steps;
  sim.frame();
  sim.frame();
  for (let i = 0; i < 20; i += 1) {
    stage.step(seconds);
    await stage.flush();
    await tick();
  }
  const cam = stage.camera;
  const vec = (v, fallback) => {
    if (!v) return fallback;
    const [x, y, z] = String(v).split(',').map(Number);
    return { x, y, z };
  };
  const eye = vec(args.eye, preset.orbitDesktopPosition);
  const at = vec(args.at, preset.orbitDesktopTarget);
  cam.fov = 35;
  cam.aspect = width / height;
  cam.updateProjectionMatrix();
  cam.position.set(eye.x, eye.y, eye.z);
  cam.lookAt(at.x, at.y, at.z);
  setClock(seconds);
  const frame = await headless.readFrame(() => stage.step(seconds));
  const counts = {};
  stage.scene.traverse((o) => {
    if (o.isMesh) {
      const key = o.material?.type ?? 'mesh';
      counts[key] = (counts[key] ?? 0) + 1;
    }
  });
  const file = path.join(outDir, `${name.replaceAll(' ', '-')}.png`);
  await sharp(Buffer.from(frame.data), {
    raw: { width, height, channels: 4 },
  })
    .png()
    .toFile(file);
  console.log(
    `${name}: ${steps} steps, ${msPerStep.toFixed(2)} ms/step, meshes ${JSON.stringify(counts)} -> ${file}`
  );
}

await server.close();
process.exit(0);
