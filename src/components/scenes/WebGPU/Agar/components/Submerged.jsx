import React, { memo, useMemo } from 'react';

import {
  cameraPosition,
  color,
  hash,
  instanceIndex,
  mix,
  mx_noise_float as noise,
  positionLocal,
  positionWorld,
  reflect,
  refract,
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
  OctahedronGeometry,
} from 'three/webgpu';

import useResource from '../hooks/useResource';
import { air, sky, surfaceNormal } from '../utils/gelVolume';
import { slime } from '../utils/liquid';
import { culturePigment } from '../utils/macroSkin';
import { sample } from '../utils/surface';

function ceiling(sim) {
  const m = new MeshBasicNodeMaterial({ side: BackSide });
  const hit = uv();
  const at = (p) => texture(sim.immersion, p).level(0);
  const trail = (p) => texture(sim.bed, p).level(0).w;
  const medium = at(hit);
  m.positionNode = vec3(
    positionLocal.xy,
    medium.w.mul(0.29).add(trail(hit).mul(0.003))
  );
  const ray = positionWorld.sub(cameraPosition).normalize();
  const clock = sim.u.clock.mul(0.054);
  const ripple = vec2(
    noise(hit.mul(42).add(vec2(clock, 0))),
    noise(hit.mul(37).add(vec2(13, clock)))
  );
  const slope = surfaceNormal(sim, hit).xz.mul(0.34).add(ripple.mul(0.22));
  const normal = vec3(slope.x, 1, slope.y).normalize().negate();
  const skyRay = refract(ray, normal, sim.u.ior);
  const window = smoothstep(0.0, 0.61, skyRay.y);
  const bounce = reflect(ray, normal);
  const lateral = vec2(1, -1);
  const offset = mix(bounce.xz, skyRay.xz, window).mul(lateral);
  const p = hit.add(offset.mul(0.0035)).add(ripple.mul(0.0032));
  const s = sample(sim, p);
  const mirror = hit.add(bounce.xz.mul(lateral).mul(0.055));
  const reflected = at(mirror);
  const rim = sky(bounce)
    .mul(0.035)
    .add(vec3(0.13, 0.083, 0.063));
  const reflection = mix(rim, vec3(0.08, 0.095, 0.073), reflected.x).add(
    vec3(0.48, 0.23, 0.01).mul(trail(mirror))
  );
  const lamp = skyRay.xz.distance(vec2(-0.38, -0.26)).mul(-3.8).exp();
  const folds = noise(skyRay.xz.mul(3.7).add(ripple.mul(0.62)));
  const caustic = folds.abs().mul(-12).exp();
  const incoming = vec3(0.41, 0.72, 0.92)
    .mul(lamp.mul(0.84).add(0.23).add(caustic.mul(0.11)))
    .add(sky(skyRay).mul(0.018));
  const light = mix(reflection, incoming, window);
  const { tissue } = culturePigment(sim, p, s);
  const density = smoothstep(0.24, 5, s.age);
  const h = (x, y) => texture(sim.surface, p.add(vec2(x, y))).level(0).x;
  const relief = vec3(
    h(-0.002, 0).sub(h(0.002, 0)),
    0.026,
    h(0, -0.002).sub(h(0, 0.002))
  ).normalize();
  const side = relief.dot(vec3(-0.62, 0.52, 0.58)).saturate();
  const grain = noise(p.mul(690)).mul(0.23);
  const body = tissue
    .mul(side.mul(1.27).add(0.47).add(grain))
    .mul(light.mul(0.28).add(0.81));
  const fringe = medium.y.mul(density.oneMinus()).mul(0.19);
  const surface = mix(
    mix(light, vec3(0.96, 0.83, 0.57), fringe),
    body,
    density
  );
  const distance = positionWorld.distance(cameraPosition);
  const tint = sim.u.tint
    .max(vec3(0.005))
    .log()
    .mul(distance.mul(sim.u.extinction).mul(0.91))
    .exp();
  const haze = distance.mul(-0.51).mul(sim.u.scatter).exp();
  const bubbles = air(hit, 79)
    .add(air(hit, 39))
    .add(air(hit.add(ripple.mul(0.002)), 211).mul(0.43));
  const lit = mix(
    sim.u.tint.mul(0.15),
    surface.mul(mix(tint, vec3(1), density.mul(0.78).max(window.mul(0.68)))),
    haze
  );
  m.colorNode = slime(sim, p, lit)
    .mul(mix(vec3(1), tint, s.vein.mul(0.33)))
    .add(color('#ffedcf').mul(bubbles).mul(0.36));
  return m;
}

function threads(sim) {
  const m = new MeshBasicNodeMaterial({
    side: BackSide,
    transparent: true,
    depthWrite: false,
  });
  const p = uv();
  const fiber = texture(sim.threads, p).level(0);
  const near = texture(sim.immersion, p).level(0);
  m.positionNode = vec3(
    positionLocal.xy,
    near.w.mul(0.2).sub(0.012).sub(fiber.z.add(fiber.w).mul(0.009))
  );
  m.colorNode = mix(vec3(1, 0.85, 0.56), vec3(0.6, 0.38, 0.16), fiber.y);
  m.opacityNode = fiber.x
    .add(fiber.y)
    .mul(0.76)
    .mul(near.x.mul(0.74).oneMinus());
  return m;
}

function Filaments({ sim }) {
  const mesh = useMemo(() => threads(sim), [sim]);
  useResource(mesh);
  return (
    <mesh rotation-x={-Math.PI / 2} material={mesh}>
      <planeGeometry args={[6, 6, 256, 256]} />
    </mesh>
  );
}
const ThreadLayer = memo(Filaments);
function Submerged({ sim }) {
  const surface = useMemo(() => ceiling(sim), [sim]);

  const dust = useMemo(() => {
    const g = new InstancedBufferGeometry();
    const shape = new OctahedronGeometry(1, 1);
    g.setAttribute('position', shape.attributes.position);
    g.instanceCount = 380;
    return g;
  }, []);
  const mat = useMemo(() => {
    const m = new MeshBasicNodeMaterial({
      transparent: true,
      depthWrite: false,
      opacity: 0.48,
    });
    const rand = (k) => hash(instanceIndex.add(k));
    const h = rand(390).mul(0.185).sub(0.2);
    const r = rand(102).pow(5).mul(0.0018).add(0.00034);
    m.positionNode = positionLocal
      .mul(r)
      .add(vec3(rand(13).sub(0.5), h, rand(89).sub(1.67)));
    m.colorNode = varying(
      vec3(1, 0.76, 0.47).mul(rand(54).pow(3).mul(2).add(0.09))
    );
    return m;
  }, []);
  useResource(surface);
  useResource(dust);
  useResource(mat);
  return (
    <>
      <mesh rotation-x={-Math.PI / 2} material={surface}>
        <planeGeometry args={[6, 6, 256, 256]} />
      </mesh>
      {sim.threads && <ThreadLayer sim={sim} />}
      <mesh geometry={dust} material={mat} frustumCulled={false} />
    </>
  );
}
export default memo(Submerged);
