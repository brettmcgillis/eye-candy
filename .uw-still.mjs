/* eslint-disable */
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { createRecorder, rasterize } from '/private/tmp/claude-501/s/675149949575/scratchpad/svgCanvas.mjs';
import { createServer } from 'vite';

import {
  createHeadlessRenderer,
  loadThree,
  setClock,
  stubCanvas,
} from './scripts/lib/headlessWebgpu.mjs';
import { REPO_ROOT } from './scripts/lib/loadModules.mjs';
import {
  installGltfLoader,
  installTextureLoader,
} from './scripts/lib/r3fHeadless.mjs';

const [shotsFile, outDir, W = '960', H = '540'] = process.argv.slice(2);
const width = Number(W);
const height = Number(H);
const shots = JSON.parse(await readFile(shotsFile, 'utf8'));

const SCENE = '/src/components/scenes/WebGPU/UrbanWildlife';
const STUBS = {
  '\0uw-leva': `export const folder = (s) => s; export const button = () => ({});
    export const useControls = () => ({}); export const levaStore = { getData: () => ({}) };`,
  '\0uw-rig': `export const CameraRig = () => null; export const useSceneCameraControls = () => ({});`,
};

const fakeCanvas = (w = 1, h = 1) => {
  const canvas = {
    width: w,
    height: h,
    style: {},
    addEventListener() {},
    removeEventListener() {},
  };
  const ctx = createRecorder(canvas);
  canvas.getContext = () => ctx;
  return canvas;
};

const { THREE } = await loadThree();
installTextureLoader(THREE);
installGltfLoader(
  (await import('three/addons/loaders/GLTFLoader.js')).GLTFLoader
);
installGltfLoader((await import('three-stdlib')).GLTFLoader);

Object.defineProperty(THREE.CanvasTexture.prototype, 'isDataTexture', {
  get() {
    const img = this.image;
    if (img && !img.data && img.width) {
      img.data = new Uint8Array(img.width * img.height * 4).fill(150);
    }
    return true;
  },
});

globalThis.ProgressEvent ??= class ProgressEvent extends Event {
  constructor(type, init = {}) {
    super(type);
    Object.assign(this, init);
  }
};
const nativeFetch = globalThis.fetch;
const NativeRequest = globalThis.Request;
globalThis.Request = class extends NativeRequest {
  constructor(input, init) {
    super(typeof input === 'string' && input.startsWith('/') ? `http://uw.local${input}` : input, init);
  }
};
globalThis.fetch = async (input, opts) => {
  const u = typeof input === 'string' ? input : input.url;
  const local = u.startsWith('/') ? u : u.startsWith('http://uw.local/') ? u.slice(15) : null;
  if (!local) return nativeFetch(input, opts);
  const file = path.join(REPO_ROOT, 'public', decodeURIComponent(local.split('?')[0]));
  return new Response(await readFile(file), { status: 200 });
};

const server = await createServer({
  appType: 'custom',
  configFile: false,
  logLevel: 'error',
  optimizeDeps: { noDiscovery: true },
  root: REPO_ROOT,
  resolve: {
    alias: Object.entries(
      JSON.parse(await readFile(path.join(REPO_ROOT, 'jsconfig.json'), 'utf8'))
        .compilerOptions.paths
    )
      .filter(([a]) => !a.endsWith('/*'))
      .map(([find, [target]]) => ({
        find: new RegExp(`^${find}(?=/|$)`, 'u'),
        replacement: path.join(REPO_ROOT, target),
      })),
  },
  plugins: [
    {
      name: 'uw-stubs',
      enforce: 'pre',
      resolveId(id) {
        if (id === 'leva') return '\0uw-leva';
        if (id === '@modules/cameraRig') return '\0uw-rig';
        return null;
      },
      load: (id) => STUBS[id] ?? null,
      transform(code, id) {
        if (id.endsWith('/UrbanWildlife/hooks/useSceneControls.js')) {
          return 'export default function useSceneControls() { return globalThis.__uwConfig; }';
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

const stageMod = await server.ssrLoadModule(
  '/src/modules/renderStage/createStageRoot.jsx'
);
const sceneMod = await server.ssrLoadModule(`${SCENE}/UrbanWildlife.jsx`);
const presets = (await server.ssrLoadModule(`${SCENE}/presets/presets.js`))
  .default;

globalThis.document = {
  createElement: (tag) =>
    tag === 'canvas' ? fakeCanvas() : { style: {}, appendChild() {} },
  createElementNS: () => fakeCanvas(),
  addEventListener() {},
  removeEventListener() {},
  body: { appendChild() {} },
};
globalThis.FontFace ??= class FontFace {
  constructor(family) {
    this.family = family;
  }
  load() {
    return Promise.resolve(this);
  }
};
globalThis.document.fonts = { add() {} };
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

const tick = () => new Promise((r) => setTimeout(r, 0));
const painted = new WeakSet();
async function paintLabels() {
  const labels = [];
  stage.scene.traverse((o) => {
    const map = o.material?.map;
    if (map?.isCanvasTexture && map.image?.getContext && !painted.has(map)) labels.push(map);
  });
  for (const map of labels) {
    painted.add(map);
    const { svg, data } = await rasterize(map.image.getContext('2d'), sharp);
    map.image.data = data;
    map.needsUpdate = true;
    await writeFile(path.join(outDir, 'label.svg'), svg);
    await sharp(Buffer.from(data), { raw: { width: map.image.width, height: map.image.height, channels: 4 } }).png().toFile(path.join(outDir, 'label.png'));
  }
}
let mounted = null;
for (const shot of shots) {
  const key = JSON.stringify([shot.preset, shot.overrides ?? {}]);
  if (key !== mounted) {
    globalThis.__uwConfig = {
      ...presets[shot.preset],
      ...(shot.overrides ?? {}),
      camera: {},
    };
    await stage.mount({});
    for (let i = 0; i < 300; i += 1) {
      await stage.flush();
      await tick();
      if (i % 10 === 0) stage.step(0);
    }
    mounted = key;
    globalThis.__uwT = 0;
  }
  const cam = stage.camera;
  if (shot.storyAt != null) {
    cam.fov = 45;
    cam.aspect = width / height;
    cam.near = 0.02;
    cam.updateProjectionMatrix();
    const last = globalThis.__uwT ?? 0;
    for (let time = last; time < shot.storyAt; time += 1 / 30) {
      setClock(time);
      stage.step(time);
      if (Math.round(time * 30) % 10 === 0) {
        await stage.flush();
        await tick();
      }
    }
    for (let i = 0; i < 40; i += 1) {
      await stage.flush();
      await tick();
    }
    globalThis.__uwT = shot.storyAt;
    await paintLabels();
    if (shot.eye) {
      cam.position.set(...shot.eye);
      cam.lookAt(...shot.target);
    }
    setClock(shot.storyAt);
    const frame = await headless.readFrame(() => stage.step(shot.storyAt));
    const file = path.join(outDir, `${shot.name}.png`);
    await sharp(Buffer.from(frame.data), { raw: { width, height, channels: 4 } }).png().toFile(file);
    console.log('wrote', file);
    continue;
  }
  const t = shot.t ?? 2;
  cam.fov = shot.fov ?? 45;
  cam.aspect = width / height;
  cam.near = 0.02;
  cam.updateProjectionMatrix();
  for (let s = 0; s <= 6; s += 1) {
    const time = t * (s / 6);
    cam.position.set(...shot.eye);
    cam.lookAt(...shot.target);
    setClock(time);
    stage.step(time);
    await tick();
  }
  cam.position.set(...shot.eye);
  cam.lookAt(...shot.target);
  await paintLabels();
  setClock(t);
  const frame = await headless.readFrame(() => stage.step(t));
  if (shot.probe === 'gun') {
    stage.scene.updateMatrixWorld(true);
    const hands = [];
    stage.scene.traverse((o) => { if (o.name === 'RightHand_042') hands.push(o); });
    for (const hand of hands) {
      const hp = hand.getWorldPosition(new THREE.Vector3());
      let far = null, farD = 0;
      hand.traverse((o) => {
        if (!o.isMesh || o.material?.map?.isCanvasTexture) return;
        const pos = o.geometry.attributes.position;
        for (let i = 0; i < pos.count; i += 7) {
          const v = new THREE.Vector3().fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld);
          const d = v.distanceTo(hp);
          if (d > farD) [far, farD] = [v, d];
        }
      });
      if (!far) continue;
      hand.traverse((o) => {
        if (!o.isMesh) return;
        const b = new THREE.Box3().setFromObject(o);
        console.log('  mesh', o.name, o.visible, o.material?.visible, b.getSize(new THREE.Vector3()).toArray().map((n) => +n.toFixed(3)), b.getCenter(new THREE.Vector3()).toArray().map((n) => +n.toFixed(2)));
      });
      const pts = [];
      hand.traverse((o) => {
        if (!o.isMesh || o.material?.map?.isCanvasTexture) return;
        const pos = o.geometry.attributes.position;
        for (let i = 0; i < pos.count; i += 3) pts.push(new THREE.Vector3().fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld));
      });
      const c = pts.reduce((a, p) => a.add(p), new THREE.Vector3()).divideScalar(pts.length);
      let ax = new THREE.Vector3(1, 0.3, 0.2).normalize();
      for (let it = 0; it < 50; it += 1) {
        const n = new THREE.Vector3();
        pts.forEach((p) => { const d = p.clone().sub(c); n.addScaledVector(d, d.dot(ax)); });
        ax = n.normalize();
      }
      const proj = pts.map((p) => p.clone().sub(c).dot(ax));
      const lo = Math.min(...proj), hi = Math.max(...proj);
      const hproj = hp.clone().sub(c).dot(ax);
      if (Math.abs(hproj - hi) < Math.abs(hproj - lo)) ax.negate();
      const invQ = hand.getWorldQuaternion(new THREE.Quaternion()).invert();
      console.log('pca span', (hi - lo).toFixed(3), 'hand at', hproj.toFixed(3), 'axisLocal', ax.clone().applyQuaternion(invQ).toArray().map((n) => +n.toFixed(3)));
      const inv = hand.getWorldQuaternion(new THREE.Quaternion()).invert();
      const dir = far.clone().sub(hp).normalize().applyQuaternion(inv);
      const px = (v) => { const q = v.clone().project(cam); return [Math.round((q.x + 1) * width / 2), Math.round((1 - q.y) * height / 2)]; };
      console.log('px hand', px(hp), 'far', px(far));
      hand.traverse((o) => { if (o.isMesh) { const b = new THREE.Box3().setFromObject(o); console.log('  px', px(b.min), px(b.max)); } });
      const mount = hand.children.find((ch) => ch.isGroup && !ch.isBone);
      const gunRoot = mount?.children[0];
      if (gunRoot) {
        const toRoot = gunRoot.matrixWorld.clone().invert();
        const bb = new THREE.Box3();
        gunRoot.traverse((o) => {
          if (!o.isMesh) return;
          const pos = o.geometry.attributes.position;
          const m = toRoot.clone().multiply(o.matrixWorld);
          for (let i = 0; i < pos.count; i += 1) bb.expandByPoint(new THREE.Vector3().fromBufferAttribute(pos, i).applyMatrix4(m));
        });
        const rq = gunRoot.getWorldQuaternion(new THREE.Quaternion());
        const hq = hand.getWorldQuaternion(new THREE.Quaternion()).invert();
        const inHand = (v) => v.clone().applyQuaternion(rq).applyQuaternion(hq).toArray().map((n) => +n.toFixed(3));
        const cen = new THREE.Vector3(); let cnt = 0;
        gunRoot.traverse((o) => {
          if (!o.isMesh) return;
          const pos = o.geometry.attributes.position;
          const m = toRoot.clone().multiply(o.matrixWorld);
          for (let i = 0; i < pos.count; i += 1) { cen.add(new THREE.Vector3().fromBufferAttribute(pos, i).applyMatrix4(m)); cnt += 1; }
        });
        console.log('gun centroid', cen.divideScalar(cnt).toArray().map((n) => +n.toFixed(3)));
        console.log('gunRoot bbox min', bb.min.toArray().map((n) => +n.toFixed(3)), 'max', bb.max.toArray().map((n) => +n.toFixed(3)));
        console.log('gun local axes in hand: x', inHand(new THREE.Vector3(1, 0, 0)), 'y', inHand(new THREE.Vector3(0, 1, 0)), 'z', inHand(new THREE.Vector3(0, 0, 1)));
      }
      const toCam = cam.position.clone().sub(hp).normalize();
      console.log('world', far.clone().sub(hp).normalize().toArray().map((n) => +n.toFixed(2)), 'toCam', toCam.toArray().map((n) => +n.toFixed(2)), 'far', far.toArray().map((n) => +n.toFixed(2)));
      console.log('gun', hp.toArray().map((n) => +n.toFixed(3)), 'len', farD.toFixed(3), 'axis', dir.toArray().map((n) => +n.toFixed(3)));
    }
  }
  if (shot.probe === 'cassette') {
    let cas;
    stage.scene.traverse((o) => {
      if (o.isMesh && o.material?.map?.isCanvasTexture) cas = o;
    });
    const g = cas.geometry;
    const uv = g.attributes.uv;
    const pos = g.attributes.position;
    const idx = g.index;
    const tri = (k) => (idx ? idx.getX(k) : k);
    const find = (u, v) => {
      for (let k = 0; k < (idx ? idx.count : pos.count); k += 3) {
        const a = tri(k), b = tri(k + 1), c = tri(k + 2);
        const [ax, ay, bx, by, cx, cy] = [uv.getX(a), uv.getY(a), uv.getX(b), uv.getY(b), uv.getX(c), uv.getY(c)];
        const d = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy);
        const l1 = ((by - cy) * (u - cx) + (cx - bx) * (v - cy)) / d;
        const l2 = ((cy - ay) * (u - cx) + (ax - cx) * (v - cy)) / d;
        const l3 = 1 - l1 - l2;
        if (l1 >= 0 && l2 >= 0 && l3 >= 0) {
          const P = new THREE.Vector3();
          [[a, l1], [b, l2], [c, l3]].forEach(([i, l]) =>
            P.add(new THREE.Vector3().fromBufferAttribute(pos, i).multiplyScalar(l))
          );
          const A = new THREE.Vector3().fromBufferAttribute(pos, a);
          const B = new THREE.Vector3().fromBufferAttribute(pos, b);
          const C = new THREE.Vector3().fromBufferAttribute(pos, c);
          const n = B.sub(A).cross(C.sub(A)).transformDirection(cas.matrixWorld);
          return { p: P.applyMatrix4(cas.matrixWorld), n };
        }
      }
      return null;
    };
    const labels = {
      A: (lx, ly) => [122 + (54 - ly), 136 + 120 - lx],
      B: (lx, ly) => [176 + 54 - (54 - ly), 136 + lx],
    };
    cas.updateMatrixWorld(true);
    const report = Object.entries(labels).map(([side, f]) => {
      const pt = (lx, ly) => {
        const [x, y] = f(lx, ly);
        const hit = find(x / 256, y / 256);
        return hit && { cam: hit.p.clone().applyMatrix4(cam.matrixWorldInverse), n: hit.n, p: hit.p };
      };
      const top = pt(60, 3), bot = pt(60, 51), left = pt(8, 45), right = pt(112, 45);
      if (!top || !bot || !left || !right) return { side, missing: true };
      const facing = top.n.dot(cam.position.clone().sub(top.p)) > 0;
      let hand = cas;
      while (hand && !/Hand_0/.test(hand.name)) hand = hand.parent;
      const inv = hand.getWorldQuaternion(new THREE.Quaternion()).invert();
      const loc = (v) => v.clone().normalize().applyQuaternion(inv).toArray().map((n) => +n.toFixed(3));
      return {
        side, facing, upright: top.cam.y > bot.cam.y, readable: right.cam.x > left.cam.x,
        hand: hand.name, up: loc(top.p.clone().sub(bot.p)), right: loc(right.p.clone().sub(left.p)), normal: loc(top.n),
      };
    });
    console.log('cassette label', JSON.stringify(report));
  }
  const file = path.join(outDir, `${shot.name}.png`);
  await sharp(Buffer.from(frame.data), { raw: { width, height, channels: 4 } })
    .png()
    .toFile(file);
  console.log('wrote', file);
}

await server.close();
process.exit(0);
