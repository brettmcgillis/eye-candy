import React, { memo, useMemo } from 'react';

import {
  cameraPosition,
  cameraViewMatrix,
  color,
  mix,
  mx_noise_float as noise,
  positionLocal,
  positionWorld,
  reflect,
  refract,
  screenUV,
  smoothstep,
  texture,
  uv,
  vec2,
  vec3,
  vec4,
  viewportSharedTexture,
} from 'three/tsl';
import {
  BackSide,
  MeshBasicNodeMaterial,
  MeshPhysicalNodeMaterial,
} from 'three/webgpu';

import isMobileDevice from '@utils/isMobileDevice';

import useResource from '../hooks/useResource';
import gelVolume, { air } from '../utils/gelVolume';
import { slime } from '../utils/liquid';
import {
  agarScatter,
  snellFresnel,
  submergedAgarHeight,
} from '../utils/submergedOptics';
import { cubicField, sample, surfaceNormalView } from '../utils/surface';

function createTopSurface(sim) {
  const m = new MeshPhysicalNodeMaterial({
    color: '#000000',
    ior: 1.345,
    roughness: 0.135,
  });
  const p = uv();
  const s = sample(sim, p);
  const fluid = texture(sim.immersion, p).level(0);
  const gelHeight = fluid.w.sub(s.bed.y.mul(0.046));
  m.positionNode = vec3(positionLocal.xy, gelHeight.add(s.vein.mul(0.032)));
  m.maskNode = s.radius.lessThan(0.5);
  m.normalNode = surfaceNormalView(p, gelHeight.add(s.vein.mul(0.038)));
  const pulse = sim.u.tick.mul(0.16).add(p.x.mul(35)).sin().mul(0.16).add(0.83);
  const bulk = mix(
    gelVolume(sim, p, s),
    color('#271722'),
    s.bed.z.mul(sim.u.bolts).mul(0.86)
  );
  m.emissiveNode = mix(bulk, color('#ffb514').mul(pulse), s.vein);
  if (sim.cinema) {
    m.emissiveNode = slime(sim, p, bulk);
    m.normalNode = surfaceNormalView(p, gelHeight.add(s.bed.w.mul(0.035)));
    m.colorNode = color('#d49313').mul(s.vein).mul(0.18);
  }
  return m;
}

function createSubmergedSurface(sim) {
  const m = new MeshBasicNodeMaterial({
    side: BackSide,
    transparent: true,
    depthWrite: false,
  });
  const p = uv();
  const s = sample(sim, p);
  const fluid = cubicField(sim.immersion, p, 256);
  const agarY = submergedAgarHeight(fluid, s);
  m.positionNode = vec3(
    positionLocal.xy,
    agarY.sub(0.004).sub(s.vein.mul(0.008))
  );
  m.maskNode = s.radius.lessThan(0.5);

  const readH = (dx, dy) => {
    const q = p.add(vec2(dx, dy));
    return submergedAgarHeight(
      cubicField(sim.immersion, q, 256),
      sample(sim, q)
    );
  };
  const micro = vec2(
    noise(p.mul(24).add(vec2(sim.u.clock.mul(0.006), 0))),
    noise(p.mul(24).add(vec2(11.7, sim.u.clock.mul(0.006))))
  ).mul(0.0018);
  const gx = readH(-0.004, 0).sub(readH(0.004, 0)).add(micro.x);
  const gz = readH(0, 0.004).sub(readH(0, -0.004)).add(micro.y);
  const normalUp = vec3(gx, 0.048, gz).normalize();
  const normalDown = normalUp.negate();

  const incident = positionWorld.sub(cameraPosition).normalize();
  const cosI = incident.dot(normalUp).clamp(0, 1);
  const { fresnel, inWindow, cosT } = snellFresnel(sim.u.ior, cosI);
  const skyRay = refract(incident, normalDown, sim.u.ior);

  const airMask = smoothstep(0.35, 3.8, s.age).oneMinus();
  const deflect = cameraViewMatrix.mul(vec4(skyRay.sub(incident), 0)).xy;
  const shift = deflect
    .mul(vec2(1, -1))
    .mul(0.042)
    .mul(airMask)
    .mul(inWindow)
    .clamp(vec2(-0.055), vec2(0.055));
  const disp = cosT.oneMinus().pow(2.4).mul(0.065).mul(inWindow).mul(airMask);
  const clampUV = (q) => q.clamp(vec2(0.002), vec2(0.998));
  const uvR = clampUV(screenUV.add(shift.mul(disp.add(1))));
  const uvG = clampUV(screenUV.add(shift));
  const uvB = clampUV(screenUV.add(shift.mul(disp.oneMinus())));
  const above = vec3(
    viewportSharedTexture(uvR).r,
    viewportSharedTexture(uvG).g,
    viewportSharedTexture(uvB).b
  );

  const bounce = reflect(incident, normalDown);
  const mirrorUV = p
    .add(bounce.xz.mul(vec2(1, -1)).mul(0.085))
    .clamp(vec2(0.01), vec2(0.99));
  const reflected = cubicField(sim.immersion, mirrorUV, 256);
  const mirrorRadius = mirrorUV.distance(vec2(0.5));
  const rimCaustic = smoothstep(0.41, 0.485, mirrorRadius).mul(
    smoothstep(0.52, 0.488, mirrorRadius)
  );
  const lampPool = bounce.xz
    .distance(vec2(-0.34, -0.24))
    .mul(-2.1)
    .exp()
    .mul(0.62)
    .add(0.24);
  const warmGel = sim.u.tint
    .mul(vec3(1.18, 0.72, 0.32))
    .mul(lampPool)
    .add(vec3(0.022, 0.011, 0.004));
  const deepGel = sim.u.tint.mul(vec3(0.24, 0.14, 0.07));
  const meniscusSlope = smoothstep(0.05, 0.28, normalUp.xz.length());
  const tir = mix(warmGel, deepGel, reflected.x.mul(0.74))
    .add(vec3(1.12, 0.74, 0.34).mul(rimCaustic).mul(0.5))
    .add(vec3(0.98, 0.86, 0.64).mul(meniscusSlope).mul(0.36));

  const windowEdge = smoothstep(0.015, 0.16, cosT)
    .oneMinus()
    .mul(inWindow)
    .mul(airMask);
  const sheen = vec3(1.0, 0.9, 0.74).mul(windowEdge).mul(0.18);
  const reflectWeight = mix(fresnel.mul(0.22), fresnel, airMask);
  const combined = mix(above, tir, reflectWeight).add(sheen);
  const interfaceGlint = air(p, 96)
    .add(air(p, 192).mul(0.4))
    .mul(airMask.mul(0.55).add(0.45));
  const withSlime = mix(combined, slime(sim, p, combined), 0.72).add(
    color('#ffedcf').mul(interfaceGlint).mul(0.2)
  );

  const dist = positionWorld.distance(cameraPosition);
  m.colorNode = agarScatter(sim, dist, withSlime);
  return m;
}

function GelSurface({ sim, under = false }) {
  const material = useMemo(
    () => (under ? createSubmergedSurface(sim) : createTopSurface(sim)),
    [sim, under]
  );
  let steps = 256;
  if (under && !isMobileDevice()) steps = 384;
  useResource(material);
  return (
    <mesh
      rotation-x={-Math.PI / 2}
      material={material}
      renderOrder={under ? 1 : 0}
    >
      <planeGeometry args={[6, 6, steps, steps]} />
    </mesh>
  );
}
export default memo(GelSurface);
