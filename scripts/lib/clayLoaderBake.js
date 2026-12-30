import {
  clay,
  claySet,
  handmade,
  sculpt,
  sd,
  setupRenderer,
} from 'claymation/kit';
import * as THREE from 'three';

import { mulberry32 } from '@utils/noise2d';

const TILE = 128;
const TILES = 11;
const POSES = 8;
const COLORS = ['#e5202a', '#0a0a0a', '#3aa6ff'];

const HALF = 0.9;
const THICK = 0.24;
const RADIUS = 0.16;
const BOUNDS = [-1.12, -0.06, -1.12, 1.12, 0.52, 1.12];

const MATERIAL = {
  detail: 1.3,
  prints: 0.9,
  scale: 3,
  boil: 0.026,
  shine: 0.42,
  tint: 0.58,
  wax: 1.2,
  grip: 0.5,
  hand: 1,
};

const POSE_OFFSET = [0, 0.05, -0.03, 0.08, -0.06, 0.04, -0.07, 0.06];

function geometryFor(index) {
  const seed = 137 + index * 977;
  const slab = sd.box(0, THICK / 2, 0, HALF, THICK / 2, HALF, RADIUS);
  const shape = handmade(slab, {
    seed,
    size: 0.46,
    amount: 0.048,
    dents: 3,
    dentSize: 0.22,
    flats: 2,
    bounds: BOUNDS,
  });
  return sculpt(shape, BOUNDS, {
    detail: 30,
    ao: 1,
    aoReach: 0.22,
    floor: 0,
  });
}

function materialFor(index, color) {
  return clay(color, {
    ...MATERIAL,
    offset: index * 1.37,
    vertexColors: true,
  });
}

function borderAlpha(ctx, x, y) {
  const image = ctx.getImageData(x, y, TILE, TILE).data;
  let edge = 0;
  for (let k = 0; k < TILE; k += 1) {
    edge += image[k * 4 + 3];
    edge += image[((TILE - 1) * TILE + k) * 4 + 3];
    edge += image[k * TILE * 4 + 3];
    edge += image[(k * TILE + TILE - 1) * 4 + 3];
  }
  return edge;
}

window.clayLoaderBake = {
  init() {
    const width = TILE * TILES;
    const height = TILE * COLORS.length * POSES;
    const atlas = Object.assign(document.createElement('canvas'), {
      width,
      height,
    });
    const actx = atlas.getContext('2d');

    const canvas = Object.assign(document.createElement('canvas'), {
      width: TILE,
      height: TILE,
    });
    document.body.appendChild(canvas);
    const renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: true,
      preserveDrawingBuffer: true,
    });
    renderer.setPixelRatio(1);
    renderer.setSize(TILE, TILE, false);

    const scene = new THREE.Scene();
    const set = claySet(scene, { sweep: false, size: 3, light: 'studio' });
    set.backdrop.visible = false;
    setupRenderer(renderer, set);
    renderer.setClearColor(0x000000, 0);

    const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 30);
    camera.position.set(0, 6.0, 0);
    camera.up.set(0, 0, -1);
    camera.lookAt(0, 0, 0);

    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(8, 8).rotateX(-Math.PI / 2),
      new THREE.ShadowMaterial({ opacity: 0.42, transparent: true })
    );
    shadow.position.y = -0.002;
    shadow.receiveShadow = true;
    scene.add(shadow);

    const geoms = Array.from({ length: TILES }, (_, i) => geometryFor(i));
    const materials = COLORS.map((color) =>
      geoms.map((_, i) => materialFor(i, color))
    );
    const mesh = new THREE.Mesh(geoms[0], materials[0][0]);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);

    for (let c = 0; c < COLORS.length; c += 1) {
      for (let p = 0; p < POSES; p += 1) {
        for (let i = 0; i < TILES; i += 1) {
          const rand = mulberry32((p + 1) * 131 + i * 977 + c * 17);
          const material = materials[c][i];
          const m = material.userData.clay;
          m.uClaySeed.value = 1 + p * 131 + i * 173;
          m.uClayOff.value = i * 1.37 + POSE_OFFSET[p];
          mesh.geometry = geoms[i];
          mesh.material = material;
          mesh.rotation.y = (rand() - 0.5) * 0.042;
          mesh.position.set((rand() - 0.5) * 0.06, 0, (rand() - 0.5) * 0.06);
          mesh.updateMatrixWorld(true);
          renderer.render(scene, camera);
          actx.drawImage(renderer.domElement, i * TILE, (c * POSES + p) * TILE);
        }
      }
    }

    const edges = [];
    for (let r = 0; r < COLORS.length * POSES; r += 1)
      for (let i = 0; i < TILES; i += 1)
        edges.push(borderAlpha(actx, i * TILE, r * TILE));
    this.debug = {
      edgesTouched: edges.filter((v) => v > 0).length,
      maxEdge: Math.max(...edges),
    };
    this.meta = {
      tile: TILE,
      tiles: TILES,
      poses: POSES,
      colors: COLORS,
      tileUnits: 60,
      slabUnits: 36,
    };
    const [, data] = atlas.toDataURL('image/webp', 0.92).split(',');
    this.data = data;
    this.width = width;
    this.height = height;
  },
  capture() {
    return {
      width: this.width,
      height: this.height,
      data: this.data,
      debug: this.debug,
      meta: this.meta,
    };
  },
};
