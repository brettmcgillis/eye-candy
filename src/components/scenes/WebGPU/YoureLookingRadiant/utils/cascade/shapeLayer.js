import {
  Fn,
  clamp,
  float,
  instanceIndex,
  int,
  positionGeometry,
  select,
  storage,
  uniform,
  varying,
  vec3,
  vec4,
} from 'three/tsl';
import * as THREE from 'three/webgpu';

import { MAX_SHAPES } from './shapeList';
import { shapeBound, shapeDistance } from './shapeSdf';

// Every shape as one instanced quad over its bound, blended premultiplied
// "over" in list order: (emission * a, a). Drawn into the cascade's grid and
// again at screen size, so each shape only costs the pixels it covers. Every
// instance is always drawn; those past shapeCount collapse to nothing.
export default function createShapeLayer({ shapesAttr, shapeCount }) {
  const shapes = storage(shapesAttr, 'vec4', MAX_SHAPES * 3).toReadOnly();
  const pixel = uniform(1);
  const dilate = uniform(0);

  const geometry = new THREE.InstancedBufferGeometry();
  const quad = new THREE.PlaneGeometry(1, 1);
  geometry.index = quad.index;
  geometry.setAttribute('position', quad.getAttribute('position'));
  geometry.instanceCount = MAX_SHAPES;

  const base = int(instanceIndex).mul(3);
  const s0 = shapes.element(base);
  const s1 = shapes.element(base.add(1));
  const s2 = shapes.element(base.add(2));
  const live = int(instanceIndex).lessThan(shapeCount);
  const half = shapeBound(s0, s1).add(pixel.mul(1.5).add(dilate));
  const field = s0.xy.add(positionGeometry.xy.mul(half).mul(2));

  const material = new THREE.MeshBasicNodeMaterial({
    blendDst: THREE.OneMinusSrcAlphaFactor,
    blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
    blendSrc: THREE.OneFactor,
    blendSrcAlpha: THREE.OneFactor,
    blending: THREE.CustomBlending,
    depthTest: false,
    depthWrite: false,
    side: THREE.DoubleSide,
    transparent: true,
  });
  material.positionNode = select(live, vec3(field, 0), vec3(0));

  const p = varying(field);
  const v0 = varying(s0);
  const v1 = varying(s1);
  const v2 = varying(s2);
  material.outputNode = Fn(() => {
    const d = shapeDistance(p, v0, v1).sub(dilate);
    const a = clamp(float(0.5).sub(d.div(pixel)), 0, 1).mul(v1.z);
    return vec4(v2.xyz.mul(a), a);
  })();

  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  const scene = new THREE.Scene();
  scene.add(mesh);
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -1, 1);

  return {
    // Field rectangle [x0, x1] x [y0, y1] (y up) into `target`, pixels of
    // `pixelSize` field units, every edge pushed out by `grow`.
    draw(renderer, target, { grow, pixelSize, x0, x1, y0, y1 }) {
      camera.left = x0;
      camera.right = x1;
      camera.top = y1;
      camera.bottom = y0;
      camera.updateProjectionMatrix();
      pixel.value = pixelSize;
      dilate.value = grow;
      renderer.setRenderTarget(target);
      renderer.setClearColor(0x000000, 0);
      renderer.clear();
      renderer.render(scene, camera);
    },

    dispose() {
      geometry.dispose();
      quad.dispose();
      material.dispose();
    },
  };
}
