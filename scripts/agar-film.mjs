/* eslint-disable import/no-extraneous-dependencies, no-await-in-loop, no-console, no-param-reassign, no-restricted-syntax, no-loop-func, no-continue */
// Films Agar shot by shot on the headless renderer.
//
//   node scripts/agar-film.mjs --shots forest,drop            full-size clips
//   node scripts/agar-film.mjs --shots forest --proof 0,0.5,1 half-size stills
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdir, rename } from 'node:fs/promises';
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
    look: { default: '{}', type: 'string' },
    // Stills of one shot from listed poses: {az, el, span, fov, lens, aim}.
    poses: { type: 'string' },
    out: { default: 'output/agar-film', type: 'string' },
    proof: { type: 'string' },
    shots: { type: 'string' },
  },
});

const FPS = 30;
const proof = args.proof?.split(',').map(Number);
const poses = args.poses && JSON.parse(args.poses);
const width = proof ? 720 : 1440;
const height = proof ? 1280 : 2560;
const outDir = path.resolve(args.out);
await mkdir(outDir, { recursive: true });

const { THREE } = await loadThree();

const SCENE = '/src/components/scenes/WebGPU/Agar';
const PATHS = [
  `${SCENE}/components/AgarBed.jsx`,
  `${SCENE}/components/ColonyLayers.jsx`,
  `${SCENE}/components/DishStage.jsx`,
  `${SCENE}/components/GuttationDroplets.jsx`,
  `${SCENE}/components/MacroLens.jsx`,
  `${SCENE}/components/Sporophores.jsx`,
  `${SCENE}/components/Submerged.jsx`,
  `${SCENE}/hooks/useCultureSim.js`,
  `${SCENE}/presets/presets.js`,
  `${SCENE}/utils/lighting.js`,
  '/src/modules/lightingRig/index.js',
  '/src/modules/renderStage/index.js',
];
const loaded = await loadModules(PATHS, { noExternal: ['@react-three/fiber'] });
const [
  { default: AgarBed },
  { default: ColonyLayers },
  { default: DishStage },
  { default: GuttationDroplets },
  { default: MacroLens },
  { default: Sporophores },
  { default: Submerged },
  { default: useCultureSim },
  { PRESETS },
  { default: LIGHTING },
  { buildSceneLightingRuntimeConfig, createSceneLights },
  { createStageRoot },
] = PATHS.map((p) => loaded[p]);
const React = (await import('react')).default;
const h = React.createElement;

// ---------------------------------------------------------------- shots

const smooth = (x) => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
};
const mix = (a, b, t) => a + (b - a) * t;
const mix3 = (a, b, t) => a.map((v, i) => mix(v, b[i], t));
// Cuts land on a moving camera, so a move never eases to a full stop.
const glide = (u) => mix(u, smooth(u), 0.35);
// Distance that fits the dish rim across `part` of the frame's width.
const rimDistance = (part, fov) =>
  3.06 / (part * (9 / 16) * Math.tan((fov * Math.PI) / 360));

const still = (pose) => () => ({ focus: 0, ...pose });

// World width the frame covers at the aim point, and the distance for it.
const spanAt = (dist, fov) =>
  2 * dist * Math.tan((fov * Math.PI) / 360) * (width / height);
const distFor = (span, fov) => span / spanAt(1, fov);

// Where the scene reads as a photograph, from sweeping five cultures across
// zoom, angle and lens. Closer than `span` (world units across the frame; the
// dish is 6.1) the spore heads and folds show as models. Below `el` the table
// edge and bare backdrop appear, above it relief flattens out. A wider lens
// than `fov` stretches the near edge, and more than `lens` turns glints into
// sparkle.
const REAL = {
  el: [34, 60],
  fov: [12, 26],
  lens: [0.05, 0.16],
  span: [1, 2.4],
};

const MACRO = { film: 'Macro film', postEnabled: true };
const WIDE = { ...MACRO, postDofBokehScale: 1.6 };
const LONG = 20;

// A culture shot: `from` and `to` are {aim, az, el, span, focus}.
const culture = ({
  ease = glide,
  fov = LONG,
  from,
  lens = 0.1,
  to,
  ...rest
}) => ({
  camera: (u) => {
    const t = ease(u);
    const span = mix(from.span, to.span, t);
    return {
      aim: mix3(from.aim, to.aim, t),
      az: mix(from.az, to.az, t),
      dist: distFor(span, fov),
      el: mix(from.el, to.el, t),
      focus: mix(from.focus ?? 0, to.focus ?? 0, smooth(u)),
      lens,
      span,
    };
  },
  fov,
  look: MACRO,
  real: true,
  warm: 40,
  ...rest,
});

// One pull back, cut across the last three dishes.
function finale(u) {
  const t = mix(u, smooth(u), 0.5);
  return {
    aim: [0, 0.19, 0],
    az: mix(-16, 0, t),
    dist: mix(7.2, rimDistance(0.9, 26), t),
    el: mix(46, 89, t),
    focus: 0,
  };
}

const SHOTS = {
  // Push in while circling a fold colony.
  blush: culture({
    frames: 75,
    from: { aim: [0.1, 0.19, -0.2], az: -48, el: 40, span: 2.3 },
    preset: 'Blush & Gold',
    to: { aim: [-0.05, 0.19, -0.1], az: -14, el: 46, span: 1.45 },
  }),
  // Slide along the growing edge.
  forest: culture({
    frames: 60,
    from: { aim: [-0.6, 0.24, 0.35], az: -24, el: 37, span: 1.25 },
    preset: 'Spore Forest',
    to: { aim: [0.45, 0.24, 0.2], az: -10, el: 40, span: 1.25 },
    warm: 30,
  }),
  // Rise over wet colonies.
  yeast: culture({
    frames: 60,
    from: { aim: [0.05, 0.18, 0.25], az: 34, el: 35, span: 1.15 },
    preset: 'Crimson Yeast',
    to: { aim: [0, 0.18, 0], az: 20, el: 57, span: 1.75 },
    warm: 30,
  }),
  // Time lapse: bare gel to a crowded plate in one run of the sim.
  growth: culture({
    frames: 105,
    from: { aim: [0.15, 0.19, 0.1], az: -30, el: 52, span: 2.0 },
    preset: 'Natural History',
    speed: 7,
    to: { aim: [0, 0.19, 0], az: 12, el: 44, span: 2.35 },
    warm: 12,
  }),
  // Pull focus down the slope to an amber bead.
  amber: culture({
    frames: 60,
    from: { aim: [0.2, 0.2, 0.1], az: -44, el: 42, focus: 0.55, span: 1.3 },
    look: { ...MACRO, lightKeyIntensity: 3.3 },
    preset: 'Amber Rain',
    to: { aim: [0.05, 0.2, 0.1], az: -26, el: 46, focus: 0, span: 1.05 },
    warm: 30,
  }),
  // Travel across a crowded dark plate.
  dark: culture({
    frames: 75,
    from: { aim: [-0.9, 0.19, 0.2], az: 14, el: 43, span: 1.8 },
    preset: 'Dark Agar',
    to: { aim: [0.75, 0.19, -0.1], az: 26, el: 43, span: 1.8 },
  }),
  // Turn over the folds from above.
  pleats: culture({
    frames: 60,
    from: { aim: [0.15, 0.2, 0], az: 34, el: 58, span: 1.35 },
    preset: 'Pleated Biofilm',
    to: { aim: [0, 0.2, 0.1], az: -4, el: 42, span: 1.5 },
    warm: 30,
  }),
  // Follow the slime veins away from the lens.
  gold: culture({
    frames: 75,
    from: { aim: [0.1, 0.15, 0.75], az: -12, el: 38, span: 1.3 },
    preset: 'Liquid Gold',
    to: { aim: [0, 0.15, -0.35], az: -20, el: 44, span: 1.6 },
    warm: 34,
  }),
  // Draw back to show how far the network runs.
  network: culture({
    frames: 75,
    from: { aim: [0.15, 0.17, 0.1], az: 44, el: 38, span: 1.1 },
    preset: 'Slime Network',
    to: { aim: [0.05, 0.17, 0], az: 22, el: 54, span: 2.35 },
  }),
  // Circle the other way, where three cultures meet.
  rain: culture({
    frames: 60,
    from: { aim: [0.5, 0.19, 0.15], az: 110, el: 38, span: 1.5 },
    preset: 'After Rain',
    to: { aim: [0.55, 0.19, -0.1], az: 78, el: 45, span: 1.9 },
  }),
  bretdual: {
    camera: (u) => finale(u / 4),
    fov: 26,
    frames: 45,
    look: WIDE,
    preset: 'Bret Dual Culture',
    warm: 20,
  },
  reversaldual: {
    camera: (u) => finale((1 + u) / 4),
    fov: 26,
    frames: 45,
    look: WIDE,
    preset: 'Reversal Dual Culture',
    warm: 20,
  },
  argyledual: {
    camera: (u) => {
      const pose = finale((1 + u) / 2);
      return { ...pose, az: pose.az + 90 };
    },
    fov: 26,
    frames: 90,
    look: WIDE,
    preset: 'Argyle Dual Culture',
    warm: 20,
  },
};

// ---------------------------------------------------------------- stage

function Stage({ config }) {
  const sim = useCultureSim(config, false);
  const under = config.film === 'Submerged';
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
  return h(
    React.Fragment,
    null,
    h('primitive', { object: lights }),
    h(DishStage, {
      gel: config.gel,
      macro: !!sim.macro,
      tableColor: config.tableColor,
      under,
      volume: !!sim.immersion,
    }),
    h(AgarBed, { sim, under }),
    h(ColonyLayers, { sim, under }),
    sim.cinema && h(Sporophores, { sim, under }),
    h(GuttationDroplets, { sim }),
    under && h(Submerged, { sim }),
    h(MacroLens, { config, focusAt: () => null, samples: 48, sim, under })
  );
}

const headless = await createHeadlessRenderer({
  configure(renderer, T) {
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFSoftShadowMap;
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1;
  },
  height,
  width,
});
const { renderer, target } = headless;
renderer.setOutputRenderTarget(target);

const stage = await createStageRoot({
  Stage,
  canvas: stubCanvas(width, height),
  height,
  pixelRatio: 1,
  renderer,
  width,
});
// eslint-disable-next-line no-underscore-dangle
const { nodeFrame } = renderer._nodes;

// The scene's blur holds steady as the camera closes in. A real aperture
// blurs more the closer it gets, so `lens` is that aperture's width in world
// units and the bokeh scale follows from it.
function bokehFor({ dist, lens }, fov, { postDofFocalLength }) {
  const frameHeight = spanAt(dist, fov) * (height / width);
  return (
    ((lens / 2) * (1080 / frameHeight) * postDofFocalLength) / (1.24 * dist)
  );
}

// Spherical pose with its own up vector, so a shot can run from straight
// overhead to the horizon without the frame rolling.
function place(camera, pose, config) {
  const az = (pose.az * Math.PI) / 180;
  const el = (pose.el * Math.PI) / 180;
  const aim = new THREE.Vector3(...pose.aim);
  camera.position
    .set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el))
    .multiplyScalar(pose.dist)
    .add(aim);
  camera.up.set(
    -Math.sin(az) * Math.sin(el),
    Math.cos(el),
    -Math.cos(az) * Math.sin(el)
  );
  camera.lookAt(aim);
  camera.updateMatrixWorld(true);
  config.postDofFocusDistance = pose.dist + (pose.focus ?? 0);
  if (pose.lens) config.postDofBokehScale = bokehFor(pose, camera.fov, config);
}

function openEncoder(file) {
  const child = spawn(
    'ffmpeg',
    `-y -loglevel error -f rawvideo -pix_fmt rgba -s ${width}x${height} -r ${FPS} -i - -vf scale=out_color_matrix=bt709 -c:v libx264 -preset veryfast -crf 11 -pix_fmt yuv420p -color_primaries bt709 -color_trc bt709 -colorspace bt709`
      .split(' ')
      .concat(file),
    { stdio: ['pipe', 'inherit', 'inherit'] }
  );
  const closed = once(child, 'close');
  return {
    async close() {
      child.stdin.end();
      const [code] = await closed;
      if (code) throw new Error(`ffmpeg exited with ${code}`);
    },
    async write(data) {
      if (!child.stdin.write(data)) await once(child.stdin, 'drain');
    },
  };
}

const names = args.shots?.split(',') ?? Object.keys(SHOTS);
for (const name of names) {
  const shot = SHOTS[name];
  for (let u = 0; shot?.real && u <= 1; u += 0.02) {
    const pose = { ...shot.camera(u), fov: shot.fov };
    for (const [key, [low, high]] of Object.entries(REAL))
      if (pose[key] < low || pose[key] > high)
        throw new Error(
          `${name}: ${key} ${pose[key]} is outside ${low}-${high}`
        );
  }
}
let revision = 0;
for (const name of names) {
  // `@Preset Name` films any preset with --poses, to audition a subject.
  const shot = name.startsWith('@')
    ? {
        camera: still({ aim: [0, 0.19, 0] }),
        fov: 20,
        frames: 1,
        look: PRESETS[name.slice(1)].film === 'Submerged' ? {} : MACRO,
        preset: name.slice(1),
        warm: 40,
      }
    : SHOTS[name];
  if (!shot) throw new Error(`Unknown shot: ${name}`);
  const started = Date.now();
  revision += 1;
  const config = {
    ...PRESETS[shot.preset],
    ...shot.look,
    ...JSON.parse(args.look),
    postDofFocusMode: 'manual',
    pull: 0,
    revision,
    ...(shot.speed && { speed: shot.speed }),
  };
  await stage.mount({ config });
  await stage.flush();

  const { camera } = stage;
  Object.assign(camera, {
    aspect: width / height,
    far: 120,
    fov: shot.fov,
    near: 0.05,
  });
  camera.updateProjectionMatrix();

  if (poses) {
    let clock = 0;
    const draw = (dt) => {
      clock += dt;
      setClock(clock);
      nodeFrame.time = clock;
      nodeFrame.deltaTime = dt;
      stage.step(clock);
    };
    for (let i = 0; i < Math.max(20, shot.warm); i += 1) {
      draw(0.1);
      if (i % 10 === 0) await new Promise(setImmediate);
    }
    for (const [i, pose] of poses.entries()) {
      camera.fov = pose.fov;
      camera.updateProjectionMatrix();
      place(
        camera,
        {
          aim: shot.camera(0.5).aim,
          ...pose,
          dist: distFor(pose.span, pose.fov),
        },
        config
      );
      const { data } = await headless.readFrame(() => draw(0.001));
      await sharp(data, { raw: { channels: 4, height, width } })
        .resize(540)
        .jpeg({ quality: 92 })
        .toFile(path.join(outDir, `${name}-${String(i).padStart(2, '0')}.jpg`));
    }
    continue;
  }

  const file = path.join(outDir, `${name}.mp4`);
  const partial = path.join(outDir, `${name}.partial.mp4`);
  const encoder = proof ? null : openEncoder(partial);
  const wanted = proof?.map((u) => Math.round(u * (shot.frames - 1)));
  const last = wanted ? Math.max(...wanted) : shot.frames - 1;
  let time = 0;
  for (let frame = -shot.warm; frame <= last; frame += 1) {
    place(camera, shot.camera(Math.max(0, frame) / (shot.frames - 1)), config);
    const dt = frame < 0 ? 0.1 : 1 / FPS;
    time += dt;
    setClock(time);
    const draw = () => {
      nodeFrame.time = time;
      nodeFrame.deltaTime = dt;
      stage.step(time);
    };
    if (frame < 0 || (wanted && !wanted.includes(frame))) {
      draw();
      // Lets async compute pipelines finish compiling.
      if (frame % 10 === 0) await new Promise(setImmediate);
    } else {
      const { data } = await headless.readFrame(draw);
      if (encoder) await encoder.write(data);
      else
        await sharp(data, { raw: { channels: 4, height, width } })
          .png()
          .toFile(path.join(outDir, `${name}-${frame}.png`));
    }
  }
  if (encoder) {
    await encoder.close();
    await rename(partial, file);
  }
  console.log(name, `${((Date.now() - started) / 1000).toFixed(1)}s`);
}
headless.dispose();
process.exit(0);
