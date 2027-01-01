import React, { memo, useMemo } from 'react';

import {
  cameraPosition,
  float,
  hash,
  instanceIndex,
  mix,
  mx_noise_float as noise,
  normalView,
  positionLocal,
  positionViewDirection,
  positionWorld,
  smoothstep,
  texture,
  uv,
  varying,
  vec2,
  vec3,
} from 'three/tsl';
import {
  BackSide,
  InstancedBufferGeometry,
  MeshBasicNodeMaterial,
  PlaneGeometry,
  SphereGeometry,
} from 'three/webgpu';

import isMobileDevice from '@utils/isMobileDevice';

import useResource from '../hooks/useResource';
import { agarScatter, overheadAir } from '../utils/submergedOptics';
import { cubicField } from '../utils/surface';

function createSkyMaterial() {
  const m = new MeshBasicNodeMaterial({ side: BackSide });
  const dir = positionWorld.sub(cameraPosition).normalize();
  m.colorNode = overheadAir(dir);
  return m;
}

function createMyceliumLayersMaterial(sim, layers) {
  const m = new MeshBasicNodeMaterial({
    side: BackSide,
    transparent: true,
    depthWrite: false,
  });
  const p = uv();
  const level = float(instanceIndex).div(Math.max(1, layers - 1));
  const warp = vec2(
    noise(p.mul(22).add(level.mul(3.1))),
    noise(p.mul(22).add(vec2(7.4, level.mul(3.1))))
  ).mul(level.mul(0.0022));
  const q = p.add(warp).clamp(vec2(0.002), vec2(0.998));
  const fiber = texture(sim.threads, q).level(0);
  const fluid = cubicField(sim.immersion, q, 256);
  const flatAgar = fluid.w.sub(fluid.x.mul(0.043)).sub(fluid.y.mul(0.012));
  const depthDrop = level
    .pow(1.2)
    .mul(0.018)
    .add(0.009)
    .add(fluid.x.mul(0.022))
    .add(fiber.z.add(fiber.w).mul(0.005));

  m.positionNode = vec3(positionLocal.xy, flatAgar.sub(depthDrop));
  m.maskNode = p.distance(vec2(0.5)).lessThan(0.495);

  const dist = positionWorld.distance(cameraPosition);
  const baseCol = mix(vec3(0.98, 0.89, 0.68), vec3(0.76, 0.56, 0.34), fiber.y);
  const sunlit = fluid.y.mul(-1.15).exp().mul(0.65).add(0.38);
  const fade = varying(level).mul(0.72).oneMinus();
  m.colorNode = agarScatter(sim, dist, baseCol.mul(sunlit));
  const density = fiber.x.add(fiber.y);
  m.opacityNode = density
    .mul(fade)
    .mul(fluid.x.mul(0.62).oneMinus())
    .mul(0.55)
    .clamp(0, 0.82);
  return m;
}

function createBubblesMaterial(sim) {
  const m = new MeshBasicNodeMaterial({
    transparent: true,
    depthWrite: false,
  });
  const rand = (k) => hash(instanceIndex.add(k));
  const stratum = rand(37);
  const isInterface = stratum.lessThan(0.38);
  const isNear = stratum.greaterThan(0.78);

  const angle = rand(149).mul(6.283185);
  const rad = rand(283).sqrt().mul(isNear.select(0.34, 0.465));
  const p = vec2(0.5).add(vec2(angle.cos(), angle.sin()).mul(rad));
  const fluid = cubicField(sim.immersion, p, 256);

  const rInterface = rand(419).pow(2.8).mul(0.017).add(0.0038);
  const rMid = rand(563).pow(3.6).mul(0.012).add(0.0022);
  const rNear = rand(701).pow(2.4).mul(0.0045).add(0.0014);
  const radius = isInterface.select(rInterface, isNear.select(rNear, rMid));

  const yMid = rand(829).pow(1.3).mul(-1.2).sub(0.05);
  const yNear = rand(977).mul(-0.9).sub(0.32);
  const flatInterface = fluid.w
    .sub(fluid.x.mul(0.043))
    .sub(fluid.y.mul(0.012))
    .sub(fluid.x.mul(0.022));
  const yPos = isInterface.select(
    flatInterface.sub(radius.mul(0.78)).sub(0.007),
    isNear.select(yNear, yMid)
  );

  const driftY = sim.u.clock
    .mul(rand(1117).mul(0.006).add(0.002))
    .add(rand(1289).mul(6.28))
    .sin()
    .mul(isInterface.select(0, 0.01));

  const squash = isInterface.select(vec3(1.12, 0.68, 1.12), vec3(1));
  const worldXY = p.sub(0.5).mul(6);
  m.positionNode = positionLocal
    .mul(squash)
    .mul(radius)
    .add(vec3(worldXY.x, yPos.add(driftY), worldXY.y.negate()));

  const facing = normalView.dot(positionViewDirection).abs().clamp(0, 1);
  const fresnel = facing.oneMinus().pow(2.6);
  const catchlight = smoothstep(
    0.87,
    0.988,
    normalView.dot(vec3(-0.34, 0.72, 0.6))
  );
  const lowerCaustic = smoothstep(
    0.68,
    0.94,
    normalView.dot(vec3(0.22, -0.78, 0.58))
  );
  const dist = positionWorld.distance(cameraPosition);
  const shade = fluid.y.mul(-0.85).exp().mul(0.65).add(0.35);

  const bodyCol = mix(
    sim.u.tint.mul(vec3(0.18, 0.1, 0.04)),
    vec3(1.18, 0.96, 0.7),
    fresnel.mul(0.58)
  )
    .add(vec3(1.65, 1.56, 1.42).mul(catchlight).mul(1.35))
    .add(vec3(1.15, 0.78, 0.36).mul(lowerCaustic).mul(0.42))
    .mul(shade);

  m.colorNode = agarScatter(sim, dist, bodyCol);
  m.opacityNode = fresnel
    .mul(0.62)
    .add(catchlight.mul(0.88))
    .add(isNear.select(0.2, 0.1))
    .clamp(0, 0.9);
  return m;
}

function MyceliumStrata({ sim }) {
  const layers = isMobileDevice() ? 3 : 5;
  const geo = useMemo(() => {
    const grid = new PlaneGeometry(6, 6, 192, 192);
    const g = new InstancedBufferGeometry();
    g.index = grid.index;
    g.attributes = grid.attributes;
    g.instanceCount = layers;
    return g;
  }, [layers]);
  const mat = useMemo(
    () => createMyceliumLayersMaterial(sim, layers),
    [sim, layers]
  );
  useResource(geo);
  useResource(mat);
  return (
    <mesh
      rotation-x={-Math.PI / 2}
      geometry={geo}
      material={mat}
      renderOrder={2}
    />
  );
}
const MyceliumLayer = memo(MyceliumStrata);

function Submerged({ sim }) {
  const skyMat = useMemo(() => createSkyMaterial(), []);

  const bubbleGeo = useMemo(() => {
    const sphere = new SphereGeometry(1, 12, 8);
    const g = new InstancedBufferGeometry();
    g.index = sphere.index;
    g.attributes = sphere.attributes;
    g.instanceCount = isMobileDevice() ? 650 : 1800;
    return g;
  }, []);
  const bubbleMat = useMemo(() => createBubblesMaterial(sim), [sim]);

  useResource(skyMat);
  useResource(bubbleGeo);
  useResource(bubbleMat);

  return (
    <>
      <mesh position-y={-0.08} material={skyMat} frustumCulled={false}>
        <sphereGeometry
          args={[32, 48, 24, 0, Math.PI * 2, 0, Math.PI * 0.54]}
        />
      </mesh>
      {sim.threads && <MyceliumLayer sim={sim} />}
      <mesh
        geometry={bubbleGeo}
        material={bubbleMat}
        frustumCulled={false}
        renderOrder={3}
      />
    </>
  );
}
export default memo(Submerged);
