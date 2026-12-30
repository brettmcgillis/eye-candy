/* eslint-disable import/no-extraneous-dependencies, no-await-in-loop */
import sharp from 'sharp';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

import { createHeadlessRenderer, loadThree } from './lib/headlessWebgpu.mjs';
import { installGltfLoader, installTextureLoader } from './lib/r3fHeadless.mjs';

const { THREE } = await loadThree();
installTextureLoader(THREE);
installGltfLoader(GLTFLoader);
const loader = new GLTFLoader();
const size = 96;
const frames = 16;
const models = [
  ['garbage_bag', 'Obj_Bags_5_asset__0', 0, 0x242337],
  ['bucket', 'Object_142', Math.PI / 2],
  ['beerCase1', 'Object_118', Math.PI / 2],
  ['cardboardbox3', 'cardboard_box_3'],
  ['garbage_bag_1', 'Obj_Bags_4_asset__0', 0, 0x242337],
  ['cinderblock1', 'cinderblock1', 0, 0xce4c2e],
  ['beerBottle1', 'Object_138', Math.PI / 2],
  ['apple_core', 'AppleCore001', -Math.PI / 2],
  ['lowPolyFloppy', 'FloppyDisk_FloppyDisk_0'],
];
const output = 'src/components/scenes/WebGL/DumpsterFire/components/items.webp';
const capture = await createHeadlessRenderer({ width: size, height: size });
const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 20);
camera.position.set(0, 2.4, 6);
camera.lookAt(0, 0, 0);
const sun = new THREE.DirectionalLight(0xfff7d9, 3.2);
sun.position.set(-4, 6, 4);
const rim = new THREE.DirectionalLight(0x98cfff, 6);
rim.position.set(3, 3, -5);
scene.add(new THREE.HemisphereLight(0xffffff, 0xeecfff, 1.8), sun, rim);
const sheets = [];
capture.renderer.setClearColor(0, 0);
capture.target.colorSpace = THREE.SRGBColorSpace;
for (let i = 0; i < models.length; i += 1) {
  const [file, key, angle = 0, tint] = models[i];
  const gltf = await loader.loadAsync(`/models/${file}.glb`);
  const source = gltf.scene.getObjectByName(key);
  if (!source?.geometry) throw Error(key);
  const material = tint
    ? new THREE.MeshStandardMaterial({
        color: tint,
        roughness: 0.42,
        flatShading: true,
      })
    : source.material;
  const geometry = source.geometry.clone().rotateX(angle).center();
  geometry.computeBoundingSphere();
  const mesh = new THREE.Mesh(geometry, material);
  mesh.scale.setScalar(0.99 / geometry.boundingSphere.radius);
  scene.add(mesh);
  for (let j = 0; j < frames; j += 1) {
    mesh.rotation.y = 0.6 + (j * Math.PI * 2) / frames;
    const { data } = await capture.readFrame(() =>
      capture.renderer.render(scene, camera)
    );
    sheets.push({
      input: data,
      raw: { width: size, height: size, channels: 4 },
      left: j * size,
      top: i * size,
    });
  }
  scene.remove(mesh);
  geometry.dispose();
  material.dispose();
}
await sharp({
  create: {
    width: size * frames,
    height: size * models.length,
    channels: 4,
    background: '#00000000',
  },
})
  .composite(sheets)
  .webp({ quality: 90 })
  .toFile(output);
capture.dispose();
process.exit(0);
