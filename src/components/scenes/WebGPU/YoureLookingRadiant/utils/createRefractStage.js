import { uniform } from 'three/tsl';
import * as THREE from 'three/webgpu';

import buildRefractMaterial from './refractPass';
import { MAX_BODIES, MAX_LIGHTS, createSceneUniforms } from './sceneTSL';
import { createSceneBuffers } from './writeScene';

// The glass pass both lighting modes end on: the lit frame lands in litTarget
// and this bends it through every refracting body.
export default function createRefractStage() {
  const buffers = createSceneBuffers(MAX_LIGHTS, MAX_BODIES);
  const sceneUniforms = createSceneUniforms();
  const viewSize = uniform(new THREE.Vector2(1, 1));

  const litTarget = new THREE.RenderTarget(4, 4, {
    depthBuffer: false,
    type: THREE.HalfFloatType,
  });

  // In ball radii, measured behind the ball's centre. A distance, not a gain:
  // the offset it produces scales with the ball.
  const refractDepth = uniform(2.5);
  const refractDispersion = uniform(0.06);
  const refractIor = uniform(1.45);
  const refractReflect = uniform(0.6);

  const refractMaterial = buildRefractMaterial({
    bodyCount: sceneUniforms.bodyCount,
    bodyData: sceneUniforms.bodyData,
    bodyInfo: sceneUniforms.bodyInfo,
    fieldSize: viewSize,
    litTexture: litTarget.texture,
    refractDepth,
    refractDispersion,
    refractIor,
    refractReflect,
  });

  // Y-down, matching RadiantField's camera. The compose writes litTarget
  // through that one, so reading it back through a Y-up camera hands the
  // refraction pass a vertically mirrored frame and puts every lens on the
  // wrong side of the field.
  const refractCamera = new THREE.OrthographicCamera(0, 1, 0, 1, 0.1, 10);
  refractCamera.position.set(0, 0, 1);
  const passMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    refractMaterial
  );
  passMesh.position.set(0.5, 0.5, 0);
  const passScene = new THREE.Scene();
  passScene.add(passMesh);

  return {
    buffers,
    litTarget,
    passMesh,
    passScene,
    refractCamera,
    refractDepth,
    refractDispersion,
    refractIor,
    refractMaterial,
    refractReflect,
    sceneUniforms,
    viewSize,

    setGlass(c) {
      refractIor.value = c.refractIor;
      refractDepth.value = c.refractDepth;
      refractDispersion.value = c.refractDispersion;
      refractReflect.value = c.refractReflect;
    },
  };
}
