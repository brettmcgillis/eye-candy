/* eslint-disable import/no-extraneous-dependencies, no-await-in-loop, no-console, no-param-reassign */
import { spawn } from 'node:child_process';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { parseArgs } from 'node:util';
import sharp from 'sharp';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

import {
  createHeadlessRenderer,
  loadThree,
  setClock,
  stubCanvas,
} from './lib/headlessWebgpu.mjs';
import loadModules, { REPO_ROOT } from './lib/loadModules.mjs';
import {
  installGltfLoader,
  installTextureLoader,
  until,
} from './lib/r3fHeadless.mjs';

// Headless still & social-video renderer for WebGPU/OneInTheHand.
// Mounts the scene's real Stage, LightingRig runtime lights, and deterministic
// camera sway so recorded clips match opening the page in the browser.
//
// Examples:
//   node scripts/one-in-the-hand-capture.mjs --all
//   node scripts/one-in-the-hand-capture.mjs --preset "One In The Hand" --video --format reel
//   node scripts/one-in-the-hand-capture.mjs --preset "Two In The Cage" --video --format post

const FORMATS = {
  desktop: { height: 1080, width: 1920 },
  post: { height: 1350, width: 1080 },
  preview: { height: 960, width: 768 },
  reel: { height: 1920, width: 1080 },
  square: { height: 1080, width: 1080 },
};

const { values: args } = parseArgs({
  options: {
    all: { default: false, type: 'boolean' },
    cam: { type: 'string' },
    format: { default: 'preview', type: 'string' },
    fps: { default: '30', type: 'string' },
    height: { type: 'string' },
    out: { default: 'output/one-in-the-hand', type: 'string' },
    preset: { default: 'One In The Hand', type: 'string' },
    seconds: { type: 'string' },
    tag: { default: '', type: 'string' },
    target: { type: 'string' },
    time: { default: '1.5', type: 'string' },
    video: { default: false, type: 'boolean' },
    width: { type: 'string' },
  },
});

const size = FORMATS[args.format] || FORMATS.preview;
const width = args.width ? Number(args.width) : size.width;
const height = args.height ? Number(args.height) : size.height;
const outDir = path.resolve(REPO_ROOT, args.out);
await mkdir(outDir, { recursive: true });

const { THREE } = await loadThree();
installTextureLoader(THREE);
installGltfLoader(GLTFLoader);

const ENTRIES = {
  cameraUtils: '/src/components/scenes/WebGPU/OneInTheHand/utils/camera.js',
  lighting: '/src/components/scenes/WebGPU/OneInTheHand/utils/lighting.js',
  lightingRig: '/src/modules/lightingRig/index.js',
  presets: '/src/components/scenes/WebGPU/OneInTheHand/presets/presets.js',
  renderStage: '/src/modules/renderStage/index.js',
  stage: '/src/components/scenes/WebGPU/OneInTheHand/components/Stage.jsx',
};

const loaded = await loadModules(Object.values(ENTRIES), {
  noExternal: ['@react-three/fiber'],
});

const React = (await import('react')).default;
const PRESETS = loaded[ENTRIES.presets].default;
const LIGHTING = loaded[ENTRIES.lighting].default;
const Stage = loaded[ENTRIES.stage].default;
const { evaluateCameraSway } = loaded[ENTRIES.cameraUtils];
const { buildSceneLightingRuntimeConfig, createSceneLights } =
  loaded[ENTRIES.lightingRig];
const { createStageRoot } = loaded[ENTRIES.renderStage];

function HeadlessStage({ config }) {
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
      lights.traverse((light) => light.isLight && light.dispose?.());
    },
    [lights]
  );

  return React.createElement(
    React.Fragment,
    null,
    React.createElement('primitive', { object: lights }),
    React.createElement(Stage, { config })
  );
}

function slug(name) {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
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
  Stage: HeadlessStage,
  canvas: stubCanvas(width, height),
  height,
  pixelRatio: 1,
  renderer,
  width,
});

// eslint-disable-next-line no-underscore-dangle
const { nodeFrame } = renderer._nodes;
let clock = 0;

function aimForTime(camera, config, seconds) {
  const isPortrait = height > width;
  const basePos = isPortrait
    ? config.orbitMobilePosition
    : config.orbitDesktopPosition;
  const targetPos = isPortrait
    ? config.orbitMobileTarget
    : config.orbitDesktopTarget;
  const fov = isPortrait ? config.orbitMobileFov : config.orbitDesktopFov;

  camera.fov = fov;
  camera.aspect = width / height;
  camera.near = 0.05;
  camera.far = 50;
  camera.updateProjectionMatrix();

  const targetVec = args.target
    ? new THREE.Vector3(...args.target.split(',').map(Number))
    : new THREE.Vector3(targetPos.x, targetPos.y, targetPos.z);

  if (args.cam) {
    camera.position.set(...args.cam.split(',').map(Number));
  } else if (config.cameraSwayEnabled) {
    evaluateCameraSway(
      basePos,
      targetVec,
      seconds,
      {
        azimuthDeg: config.cameraSwayAzimuth,
        breatheDepth: config.cameraSwayDepth,
        elevationDeg: config.cameraSwayElevation,
        period: config.cameraSwayPeriod,
      },
      camera.position
    );
  } else {
    camera.position.set(basePos.x, basePos.y, basePos.z);
  }
  camera.lookAt(targetVec);
  camera.updateMatrixWorld(true);
}

async function mountPreset(config) {
  await stageRoot.mount({ config });
  await until(
    () => {
      let meshCount = 0;
      stageRoot.scene.traverse((obj) => {
        if (obj.isMesh || obj.isSkinnedMesh) meshCount += 1;
      });
      return meshCount >= 18;
    },
    'OneInTheHand assets to load',
    2000
  );
  await stageRoot.flush();
  clock = 0;
  setClock(0);
  aimForTime(stageRoot.camera, config, 0);
  stageRoot.step(0);
}

async function renderAt(config, seconds) {
  aimForTime(stageRoot.camera, config, seconds);
  setClock(seconds);
  nodeFrame.deltaTime = Math.max(0, seconds - clock);
  nodeFrame.time = seconds;
  clock = seconds;
  return headless.readFrame(() => {
    stageRoot.step(seconds);
  });
}

async function captureStill(presetName) {
  const config = PRESETS[presetName];
  if (!config) {
    throw new Error(
      `Unknown preset "${presetName}". Available: ${Object.keys(PRESETS).join(', ')}`
    );
  }
  await mountPreset(config);
  const t = Number(args.time);
  // Warm up a couple of frames so anchors, shadows, and AO settle.
  await renderAt(config, Math.max(0, t - 0.1));
  const frame = await renderAt(config, t);
  const suffix = args.tag ? `-${args.tag}` : '';
  const filePath = path.join(outDir, `${slug(presetName)}${suffix}.png`);
  await sharp(frame.data, { raw: { channels: 4, height, width } })
    .png()
    .toFile(filePath);
  console.log(`still: ${filePath}`);
}

async function captureVideo(presetName) {
  const config = PRESETS[presetName];
  if (!config) {
    throw new Error(
      `Unknown preset "${presetName}". Available: ${Object.keys(PRESETS).join(', ')}`
    );
  }
  await mountPreset(config);

  const fps = Number(args.fps);
  const duration = args.seconds
    ? Number(args.seconds)
    : config.cameraSwayPeriod;
  const totalFrames = Math.max(1, Math.round(duration * fps));
  const filePath = path.join(
    outDir,
    `${slug(presetName)}-${args.format}-${fps}fps.mp4`
  );

  // Warm up one frame before recording.
  await renderAt(config, 0);

  const encoder = spawn(
    'ffmpeg',
    [
      '-v',
      'error',
      '-y',
      '-f',
      'rawvideo',
      '-pix_fmt',
      'rgba',
      '-s',
      `${width}x${height}`,
      '-r',
      String(fps),
      '-i',
      '-',
      '-c:v',
      'libx264',
      '-preset',
      'slow',
      '-crf',
      '17',
      '-pix_fmt',
      'yuv420p',
      '-movflags',
      '+faststart',
      filePath,
    ],
    { stdio: ['pipe', 'inherit', 'inherit'] }
  );

  const encoded = new Promise((resolve, reject) => {
    encoder.once('error', reject);
    encoder.once('exit', (code) =>
      code ? reject(new Error(`ffmpeg exited ${code}`)) : resolve()
    );
  });

  for (let i = 0; i < totalFrames; i += 1) {
    const t = i / fps;
    const frame = await renderAt(config, t);
    if (!encoder.stdin.write(frame.data)) {
      await new Promise((resolve) => {
        encoder.stdin.once('drain', resolve);
      });
    }
    if ((i + 1) % fps === 0) {
      console.log(`  ${((i + 1) / fps).toFixed(0)}s / ${duration}s`);
    }
  }
  encoder.stdin.end();
  await encoded;
  console.log(`video: ${filePath}`);
}

try {
  const names = args.all ? Object.keys(PRESETS) : [args.preset];
  for (let i = 0; i < names.length; i += 1) {
    if (args.video) {
      await captureVideo(names[i]);
    } else {
      await captureStill(names[i]);
    }
  }
} finally {
  stageRoot.unmount();
  headless.dispose();
}
process.exit(0);
