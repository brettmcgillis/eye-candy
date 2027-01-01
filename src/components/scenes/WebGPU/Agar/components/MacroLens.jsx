import { memo, useLayoutEffect, useMemo, useRef } from 'react';

import { useFrame, useThree } from '@react-three/fiber';

import {
  Fn,
  Loop,
  float,
  pass,
  perspectiveDepthToViewZ,
  screenSize,
  smoothstep,
  uniform,
  uv,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import {
  PerspectiveCamera,
  RenderPipeline,
  Vector2,
  Vector3,
} from 'three/webgpu';

import isMobileDevice from '@utils/isMobileDevice';

import useResource from '../hooks/useResource';

function lens(gl, scene, camera) {
  const image = pass(scene, camera);
  const rgb = image.getTextureNode('output');
  const depth = image.getTextureNode('depth');
  const near = uniform(camera.near);
  const far = uniform(camera.far);
  const focus = uniform(1);
  const aperture = uniform(1);
  const breath = uniform(1);
  const samples = isMobileDevice() ? 9 : 19;
  const pipeline = new RenderPipeline(gl);
  pipeline.outputNode = Fn(() => {
    const p = uv().sub(0.5).mul(breath).add(0.5);
    const distance = (at) =>
      perspectiveDepthToViewZ(depth.sample(at).r, near, far).negate();
    const z = distance(p).toVar();
    const coc = focus.div(z).sub(1).mul(aperture).clamp(-10, 10);
    const sum = rgb.sample(p).rgb.toVar();
    const weight = float(1).toVar();
    Loop(samples, ({ i }) => {
      const ring = float(i).add(0.5).div(samples).sqrt();
      const angle = float(i)
        .mul(2.39996)
        .add(p.dot(vec2(387.21, 846.64)).sin().mul(0.6));
      const delta = vec2(angle.cos(), angle.sin()).mul(ring).div(screenSize);
      const at = p.add(delta.mul(coc));
      const other = distance(at);
      const w = smoothstep(-0.07, 0, other.div(z).sub(1)).mul(0.92).add(0.08);
      const shift = delta.mul(coc.abs().mul(0.054));
      const col = vec3(
        rgb.sample(at.add(shift)).r,
        rgb.sample(at).g,
        rgb.sample(at.sub(shift)).b
      );
      sum.addAssign(col.mul(w));
      weight.addAssign(w);
    });
    return vec4(
      sum.div(weight).mul(p.sub(0.5).dot(p.sub(0.5)).mul(0.42).oneMinus()),
      1
    );
  })();
  return {
    pipeline,
    near,
    far,
    focus,
    aperture,
    breath,
    dispose() {
      pipeline.dispose();
      image.dispose();
    },
  };
}
function MacroLens({ sim, under, config, focusAt }) {
  const orbit = useThree((s) => s.camera);
  const size = useThree((s) => s.size);
  const angled = config.film === 'Submerged angled';
  const camera = useMemo(() => {
    if (!under) return orbit;
    const eye = new PerspectiveCamera(125, 1, 0.004, 10);
    eye.up.set(0, 0, -1);
    eye.position.set(angled ? 0.107 : 0, -0.248, -1.17);
    eye.lookAt(0, 0, -1.17);
    return eye;
  }, [orbit, under, angled]);
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const rig = useMemo(() => lens(gl, scene, camera), [gl, scene, camera]);
  useResource(rig);
  const target = useMemo(() => new Vector3(), []);
  useLayoutEffect(() => {
    if (under && size.height) {
      camera.aspect = size.width / size.height;
      // Keep the far edge of the angled frustum inside the gel on wide screens.
      camera.fov = angled
        ? (360 / Math.PI) * Math.atan(Math.min(1.4, 1.72 / camera.aspect))
        : 125;
      camera.updateProjectionMatrix();
    }
  }, [camera, under, angled, size.width, size.height]);
  const pick = useRef(null);
  useLayoutEffect(() => {
    pick.current = null;
    if (under || config.postDofFocusMode !== 'pointer') return undefined;
    const canvas = gl.domElement;
    function aim(e) {
      const r = canvas.getBoundingClientRect();
      pick.current = focusAt(
        new Vector2(
          (2 * (e.clientX - r.left)) / r.width - 1,
          1 - (2 * (e.clientY - r.top)) / r.height
        ),
        camera
      );
    }
    canvas.addEventListener('pointerdown', aim);
    return () => canvas.removeEventListener('pointerdown', aim);
  }, [gl, camera, focusAt, under, config.postDofFocusMode]);
  useFrame((_, delta) => {
    const t = sim.u.clock.value;
    const pull = under ? 0 : Math.tanh(1.6 * Math.sin(t * 0.42)) * config.pull;
    camera.updateMatrixWorld();
    if (pick.current) target.copy(pick.current);
    else target.set(0, 0.22, 0);
    target.applyMatrix4(camera.matrixWorldInverse);
    rig.near.value = camera.near;
    rig.far.value = camera.far;
    const depth = under
      ? Math.hypot(camera.position.x, 0.27)
      : Math.max(0.1, -target.z);
    const desired =
      config.postDofFocusMode === 'manual'
        ? config.postDofFocusDistance
        : depth + pull * 0.64;
    const smoothing = config.postDofFocusSmoothing;
    rig.focus.value +=
      (desired - rig.focus.value) *
      (smoothing > 0 ? Math.min(1, smoothing * delta) : 1);
    rig.aperture.value =
      config.postEnabled && config.postDofEnabled
        ? ((config.postDofBokehScale * depth) / config.postDofFocalLength) *
          (under ? 2.1 : 1.24)
        : 0;
    rig.breath.value = 1 + pull * 0.009;
    rig.pipeline.render();
  }, 1);
  return null;
}
export default memo(MacroLens);
