import { uniform } from 'three/tsl';
import * as THREE from 'three/webgpu';

import { buildShadowMapMaterial } from '@modules/radialShadow';

import buildComposeMaterial from './buildComposeMaterial';
import createRefractStage from './createRefractStage';
import { MAX_LIGHTS, buildBodySDF } from './sceneTSL';
import buildCircleTrace from './traceCircles';

// Angular resolution of the shadow map. Still the biggest lever on cost, but a
// much smaller one than it was: each column now solves one quadratic per body
// instead of sphere-tracing up to 64 steps through an SDF.
export const DEFAULT_ANGLE_STEPS = 1024;

function makeShadowTarget() {
  const target = new THREE.RenderTarget(DEFAULT_ANGLE_STEPS, MAX_LIGHTS, {
    depthBuffer: false,
    format: THREE.RGBAFormat,
    generateMipmaps: false,
    magFilter: THREE.NearestFilter,
    minFilter: THREE.NearestFilter,
    stencilBuffer: false,
    type: THREE.HalfFloatType,
  });

  // Angle wraps at the 0/2pi seam; rows must not blend into each other, hence
  // NearestFilter above.
  target.texture.wrapS = THREE.RepeatWrapping;

  return target;
}

// Every target, uniform and material the scene needs, with no React in it.
// Deliberately not inlined in the hook: the headless still harness renders
// through this exact function, so a wiring mistake between the hook and the
// materials — a node input that never arrives and lands in the generated WGSL
// as `null` — shows up in a still rather than only in the browser.
export default function createRadiancePipeline() {
  const stage = createRefractStage();
  const { sceneUniforms, viewSize } = stage;
  const ambient = uniform(0);
  const bodyTint = uniform(new THREE.Color(0, 0, 0));
  const exposure = uniform(1);
  const fieldColor = uniform(new THREE.Color(1, 1, 1));
  const lightStrength = uniform(1);
  const origin = uniform(new THREE.Vector2());
  const softness = uniform(0.02);

  const shadowTarget = makeShadowTarget();
  const bodyFn = buildBodySDF(sceneUniforms, bodyTint);

  const shadowMaterial = buildShadowMapMaterial({
    lightCount: sceneUniforms.lightCount,
    lightData: sceneUniforms.lightData,
    marchFn: buildCircleTrace(sceneUniforms),
    maxLights: MAX_LIGHTS,
  });

  const composeMaterial = buildComposeMaterial({
    ambient,
    bodyFn,
    exposure,
    fieldColor,
    lightColor: sceneUniforms.lightColor,
    lightCount: sceneUniforms.lightCount,
    lightData: sceneUniforms.lightData,
    lightStrength,
    maxLights: MAX_LIGHTS,
    origin,
    shadowTexture: shadowTarget.texture,
    size: viewSize,
    softness,
  });

  const passCamera = new THREE.OrthographicCamera(0, 1, 1, 0, 0.1, 10);
  passCamera.position.set(0, 0, 1);
  stage.passMesh.material = shadowMaterial;

  return {
    ...stage,
    ambient,
    bodyTint,
    composeMaterial,
    exposure,
    fieldColor,
    lightStrength,
    origin,
    passCamera,
    shadowMaterial,
    shadowTarget,
    softness,
  };
}
