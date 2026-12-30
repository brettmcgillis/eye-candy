import { uniform } from 'three/tsl';
import * as THREE from 'three/webgpu';

import { createReciprocalHrc, gpuBufferOf } from '@modules/reciprocalHrc';

import buildCascadeComposeMaterial from './composeMaterial';
import buildFillKernel from './fillKernel';
import buildSceneKernel from './sceneKernel';
import createShapeLayer from './shapeLayer';
import createShapeList from './shapeList';

const FOG_MODES = { none: 0, smoke: 2, uniform: 1 };
// Growing shapes in the grid lets one thinner than a cell stop light, but
// pushes a stair-stepped dark aura past every crisp edge. Draw shapes bold
// instead.
const GRID_DILATE = 0;

function shapeTarget(width, height) {
  return new THREE.RenderTarget(width, height, {
    colorSpace: THREE.NoColorSpace,
    depthBuffer: false,
    format: THREE.RGBAFormat,
    generateMipmaps: false,
    magFilter: THREE.NearestFilter,
    minFilter: THREE.NearestFilter,
    type: THREE.HalfFloatType,
  });
}

function storageVec4(count) {
  return new THREE.StorageBufferAttribute(new Float32Array(count * 4), 4);
}

// The cascade's whole frame with no React in it, so the headless still
// harness renders through exactly what the hook does. The scene and fluence
// buffers belong to three; Reciprocal HRC runs on the same device against
// them, between three's passes and the compose.
export default function createCascadePipeline({ N, tent }) {
  const shapes = createShapeList();
  const sceneAttr = storageVec4(N * N);
  const fluenceAttr = storageVec4(N * N);
  const lightAttr = storageVec4(N * N);
  const shapesAttr = new THREE.StorageBufferAttribute(shapes.data, 4);
  const gridTarget = shapeTarget(N, N);
  const screenTarget = shapeTarget(4, 4);

  const u = {
    ambient: uniform(0),
    bodyTint: uniform(new THREE.Color(0, 0, 0)),
    bounceLight: uniform(0),
    exposure: uniform(1),
    fogColor: uniform(new THREE.Color(1, 1, 1)),
    fogCover: uniform(0.5),
    fogDensity: uniform(0),
    fogGlow: uniform(0),
    fogMode: uniform(0, 'int'),
    fogScale: uniform(3),
    fogScatter: uniform(0),
    fogSpeed: uniform(1),
    phase: uniform(0),
    shapeCount: uniform(0, 'int'),
    size: uniform(new THREE.Vector2(1, 1)),
    span: uniform(1),
  };

  const layer = createShapeLayer({ shapeCount: u.shapeCount, shapesAttr });
  const sceneKernel = buildSceneKernel({
    N,
    fluenceAttr,
    sceneAttr,
    shapesTexture: gridTarget.texture,
    u,
  });
  const composeMaterial = buildCascadeComposeMaterial({
    N,
    ambient: u.ambient,
    bodyTint: u.bodyTint,
    exposure: u.exposure,
    lightAttr,
    sceneAttr,
    screenShapes: screenTarget.texture,
    size: u.size,
    span: u.span,
  });

  const fillKernel = buildFillKernel({ N, fluenceAttr, lightAttr, sceneAttr });

  let solver = null;
  const clearColor = new THREE.Color();
  const buffer = new THREE.Vector2();

  return {
    N,
    composeMaterial,
    shapes,
    tent,
    u,

    setLook(c, { height, phase, span, width }) {
      u.span.value = span;
      u.size.value.set(width, height);
      u.phase.value = phase;
      u.exposure.value = 2 ** c.cascadeExposure;
      u.ambient.value = c.ambient;
      u.bodyTint.value.set(c.bodyTint);
      u.bounceLight.value = c.bounceLight;
      u.fogScatter.value = c.fogScatter;
      u.fogMode.value = FOG_MODES[c.fogMode] ?? 0;
      u.fogDensity.value = c.fogDensity;
      u.fogGlow.value = c.fogGlow;
      u.fogColor.value.set(c.fogColor);
      u.fogScale.value = c.fogScale;
      u.fogCover.value = c.fogCover;
      u.fogSpeed.value = c.fogSpeed;
    },

    // Call after filling `shapes` and setLook. The first frame only lets
    // three create the buffers; the solve starts on the next. Leaves the
    // render target as it found it.
    solve(renderer) {
      u.shapeCount.value = shapes.count;
      shapesAttr.needsUpdate = true;

      const span = u.span.value;
      const aspect = u.size.value.x / u.size.value.y;
      renderer.getDrawingBufferSize(buffer);
      if (screenTarget.width !== buffer.x || screenTarget.height !== buffer.y) {
        screenTarget.setSize(buffer.x, buffer.y);
      }

      const previous = renderer.getRenderTarget();
      renderer.getClearColor(clearColor);
      const clearAlpha = renderer.getClearAlpha();

      layer.draw(renderer, gridTarget, {
        grow: (GRID_DILATE * span) / N,
        pixelSize: span / N,
        x0: -span / 2,
        x1: span / 2,
        y0: -span / 2,
        y1: span / 2,
      });
      layer.draw(renderer, screenTarget, {
        grow: 0,
        pixelSize: 1 / buffer.y,
        x0: -aspect / 2,
        x1: aspect / 2,
        y0: -0.5,
        y1: 0.5,
      });

      renderer.setClearColor(clearColor, clearAlpha);
      renderer.setRenderTarget(previous);
      renderer.compute(sceneKernel);

      if (!solver) {
        const scene = gpuBufferOf(renderer, sceneAttr);
        const fluence = gpuBufferOf(renderer, fluenceAttr);
        if (!scene || !fluence) return false;
        solver = createReciprocalHrc(renderer.backend.device, N, {
          fluence,
          scene,
          tent,
        });
      }

      solver.run();
      renderer.compute(fillKernel);
      return true;
    },

    get bytes() {
      return solver?.bytes ?? 0;
    },

    dispose() {
      solver?.destroy();
      solver = null;
      layer.dispose();
      gridTarget.dispose();
      screenTarget.dispose();
      composeMaterial.dispose();
      sceneKernel.dispose?.();
      fillKernel.dispose?.();
    },
  };
}
