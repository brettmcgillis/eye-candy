import { memo, useLayoutEffect, useMemo, useRef } from 'react';

import { useFrame, useThree } from '@react-three/fiber';

import {
  Fn,
  Loop,
  float,
  getViewPosition,
  mix,
  pass,
  perspectiveDepthToViewZ,
  screenSize,
  smoothstep,
  texture,
  uniform,
  uv,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import { Matrix4, RenderPipeline, Vector2, Vector3 } from 'three/webgpu';

import isMobileDevice from '@utils/isMobileDevice';

import useResource from '../hooks/useResource';

function lens(gl, scene, camera, sim, under, samples) {
  const image = pass(scene, camera);
  const rgb = image.getTextureNode('output');
  const depth = image.getTextureNode('depth');
  const near = uniform(camera.near);
  const far = uniform(camera.far);
  const focus = uniform(1);
  const aperture = uniform(1);
  const breath = uniform(1);
  const camPos = uniform(new Vector3());
  const camWorld = uniform(new Matrix4());
  const invProj = uniform(new Matrix4());
  const lightDir = uniform(new Vector3(-0.48, 0.78, -0.38));
  const marchSteps = isMobileDevice() ? 6 : 10;
  const pipeline = new RenderPipeline(gl);
  pipeline.outputNode = Fn(() => {
    const p = uv().sub(0.5).mul(breath).add(0.5);
    const distance = (at) =>
      perspectiveDepthToViewZ(depth.sample(at).r, near, far).negate();
    const z = distance(p).toVar();
    // Blur is measured on a 1080-tall frame, so it holds at any resolution.
    const coc = focus
      .div(z)
      .sub(1)
      .mul(aperture)
      .clamp(-10, 10)
      .mul(screenSize.y.div(1080));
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
    const out = sum.div(weight).toVar();
    if (under && sim.immersion) {
      const dRaw = depth.sample(p).r;
      const viewPos = getViewPosition(p, dRaw, invProj);
      const worldHit = camWorld.mul(vec4(viewPos, 1)).xyz;
      const rayVec = worldHit.sub(camPos);
      const hitDist = rayVec.length().min(5.2);
      const rayDir = rayVec.normalize();
      const tSurf = camPos.y.negate().div(rayDir.y.max(0.001));
      const marchDist = rayDir.y
        .greaterThan(0.001)
        .select(hitDist.min(tSurf), hitDist)
        .min(3.8);
      const ds = marchDist.div(marchSteps);
      const jitter = p.dot(vec2(127.1, 311.7)).sin().mul(43758.5453).fract();
      const shafts = float(0).toVar();
      Loop(marchSteps, ({ i }) => {
        const t = float(i).add(jitter).div(marchSteps).mul(marchDist);
        const pos = camPos.add(rayDir.mul(t));
        const upT = pos.y.negate().div(lightDir.y.max(0.25));
        const hitXZ = pos.xz.add(lightDir.xz.mul(upT));
        const surfUV = vec2(
          hitXZ.x.div(6).add(0.5),
          hitXZ.y.negate().div(6).add(0.5)
        );
        const insideDish = smoothstep(0.505, 0.455, surfUV.distance(vec2(0.5)));
        const colony = texture(
          sim.immersion,
          surfUV.clamp(vec2(0.005), vec2(0.995))
        ).level(0).y;
        const sun = colony.mul(-3.1).exp().mul(insideDish);
        const nearTop = pos.y.mul(1.55).exp();
        const atten = t.mul(-0.34).mul(sim.u.extinction).exp();
        shafts.addAssign(sun.mul(nearTop).mul(atten).mul(ds));
      });
      const cosL = rayDir.dot(lightDir).clamp(-1, 1);
      const phase = cosL.mul(0.5).add(0.5).pow(2.4).mul(0.8).add(0.25);
      const beamColor = mix(
        sim.u.tint.mul(vec3(1.55, 1.05, 0.52)),
        vec3(1.25, 0.96, 0.56),
        0.52
      );
      out.addAssign(
        beamColor.mul(shafts).mul(phase).mul(sim.u.scatter).mul(0.28)
      );
    }
    const vignette = p
      .sub(0.5)
      .dot(p.sub(0.5))
      .mul(under ? 0.52 : 0.42)
      .oneMinus();
    return vec4(out.mul(vignette), 1);
  })();
  return {
    pipeline,
    near,
    far,
    focus,
    aperture,
    breath,
    camPos,
    camWorld,
    invProj,
    lightDir,
    dispose() {
      pipeline.dispose();
      image.dispose();
    },
  };
}
function MacroLens({
  sim,
  under,
  config,
  focusAt,
  samples = isMobileDevice() ? 9 : 19,
}) {
  const camera = useThree((s) => s.camera);
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const rig = useMemo(
    () => lens(gl, scene, camera, sim, under, samples),
    [gl, scene, camera, sim, under, samples]
  );
  useResource(rig);
  const target = useMemo(() => new Vector3(), []);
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
    const pull = Math.tanh(1.6 * Math.sin(t * 0.42)) * config.pull;
    camera.updateMatrixWorld();
    if (pick.current) {
      target.copy(pick.current);
    } else if (under) {
      const aimTarget = isMobileDevice()
        ? config.orbitMobileTarget
        : config.orbitDesktopTarget;
      target.set(aimTarget?.x ?? 0, aimTarget?.y ?? 0.08, aimTarget?.z ?? 0);
    } else {
      target.set(0, 0.22, 0);
    }
    target.applyMatrix4(camera.matrixWorldInverse);
    rig.near.value = camera.near;
    rig.far.value = camera.far;
    if (under) {
      rig.camPos.value.copy(camera.position);
      rig.camWorld.value.copy(camera.matrixWorld);
      rig.invProj.value.copy(camera.projectionMatrixInverse);
      const elev = ((config.lightKeyElevation ?? 32) * Math.PI) / 180;
      const az = ((config.lightKeyAzimuth ?? -55) * Math.PI) / 180;
      rig.lightDir.value
        .set(
          Math.sin(az) * Math.cos(elev),
          Math.max(0.35, Math.sin(elev)),
          Math.cos(az) * Math.cos(elev)
        )
        .normalize();
    }
    const depth = Math.max(0.15, -target.z);
    const desired =
      config.postDofFocusMode === 'manual'
        ? config.postDofFocusDistance
        : depth + pull * (under ? 0.32 : 0.64);
    const smoothing = config.postDofFocusSmoothing;
    rig.focus.value +=
      (desired - rig.focus.value) *
      (smoothing > 0 ? Math.min(1, smoothing * delta) : 1);
    rig.aperture.value =
      config.postEnabled && config.postDofEnabled
        ? ((config.postDofBokehScale * depth) / config.postDofFocalLength) *
          (under ? 1.15 : 1.24)
        : 0;
    rig.breath.value = 1 + pull * 0.009;
    rig.pipeline.render();
  }, 1);
  return null;
}
export default memo(MacroLens);
