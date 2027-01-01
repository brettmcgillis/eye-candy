import React, { memo, useMemo } from 'react';

import {
  cameraPosition,
  color,
  float,
  mix,
  mx_noise_float as noise,
  normalView,
  positionViewDirection,
  positionWorld,
  reflectView,
  refract,
  screenUV,
  smoothstep,
  uv,
  vec2,
  vec3,
  viewportSharedTexture,
} from 'three/tsl';
import {
  BackSide,
  DoubleSide,
  MeshBasicNodeMaterial,
  MeshPhysicalNodeMaterial,
  MeshStandardNodeMaterial,
  Vector2,
} from 'three/webgpu';

import useResource from '../hooks/useResource';

const section = [
  [2.99, -0.19],
  [3.002, 0.19],
  [3.01, 0.218],
  [3.024, 0.225],
  [3.043, 0.219],
  [3.052, 0.196],
  [3.06, -0.22],
  [3.04, -0.26],
  [2.99, -0.276],
  [2.99, -0.19],
].map(([x, y]) => new Vector2(x, y));

function DishStage({ tableColor, gel, volume, macro = true, under = false }) {
  const bottomY = -0.264;
  let meniscusTop = 0.047;
  if (volume) meniscusTop = 0.084;
  else if (macro) meniscusTop = 0.071;
  const sideHeight = meniscusTop - bottomY;
  const sideCenterY = (bottomY + meniscusTop) * 0.5;
  const glass = useMemo(() => {
    const m = new MeshPhysicalNodeMaterial({
      transparent: true,
      side: DoubleSide,
      roughness: 0.06,
      depthWrite: false,
      color: '#bfe0e2',
      ior: 1.47,
      transmission: 0.88,
      thickness: 0.054,
    });
    const fresnel = normalView
      .dot(positionViewDirection)
      .abs()
      .oneMinus()
      .pow(3.4);
    const softbox = smoothstep(0.86, 0.905, reflectView.x.abs()).mul(0.72);
    const basePipe = smoothstep(-0.21, -0.265, positionWorld.y).mul(0.42);
    m.emissiveNode = vec3(0.88, 0.96, 1.0).mul(
      softbox.add(fresnel.mul(0.48)).add(basePipe)
    );
    m.opacityNode = fresnel
      .mul(0.62)
      .add(softbox.mul(0.35))
      .add(0.12)
      .clamp(0, 0.92);
    return m;
  }, []);
  const lip = useMemo(() => {
    const m = new MeshPhysicalNodeMaterial({
      color: '#172326',
      roughness: 0.11,
      clearcoat: 1,
    });
    const strip = smoothstep(0.64, 0.72, reflectView.x.abs())
      .mul(0.85)
      .add(smoothstep(0.91, 0.97, reflectView.y.abs()));
    const glint = positionWorld.x
      .mul(0.8)
      .add(positionWorld.z.mul(0.65))
      .sin()
      .abs()
      .pow(2);
    const rimTint = under
      ? color(gel)
          .mul(vec3(0.9, 0.6, 0.32))
          .add(vec3(0.16, 0.14, 0.12))
      : vec3(0.84, 0.96, 1);
    m.emissiveNode = rimTint.mul(
      strip.add(0.055).mul(glint.mul(1.7).add(0.14))
    );
    return m;
  }, [gel, under]);
  const table = useMemo(() => {
    const m = new MeshStandardNodeMaterial();
    const d = uv().distance(vec2(0.5)).mul(60);
    const shadow = smoothstep(2.94, 3.49, d).mul(0.72).add(0.24);
    m.colorNode = color(tableColor)
      .mul(shadow)
      .mul(smoothstep(2, 7, d).mul(0.65).oneMinus());
    return m;
  }, [tableColor]);
  const vessel = useMemo(() => {
    const m = new MeshBasicNodeMaterial({ side: BackSide });
    const base = color(gel);
    const dist = positionWorld.distance(cameraPosition);
    const depth = smoothstep(-2.4, 0.04, positionWorld.y);
    const meniscusBand = smoothstep(-0.14, 0.01, positionWorld.y).mul(
      smoothstep(0.06, -0.02, positionWorld.y)
    );
    const angle = positionWorld.x.mul(0.62).add(positionWorld.z.mul(0.78));
    const caustic = angle.mul(3.5).sin().abs().pow(3).mul(meniscusBand);
    const deep = base.mul(vec3(0.08, 0.045, 0.022));
    const mid = base.mul(vec3(0.56, 0.34, 0.16));
    const wall = mix(deep, mid, depth.pow(1.4)).add(
      vec3(1.0, 0.72, 0.34).mul(meniscusBand.mul(0.24).add(caustic.mul(0.42)))
    );
    const falloff = base.max(vec3(0.012)).log().mul(dist.mul(0.18)).exp();
    m.colorNode = wall.mul(falloff);
    return m;
  }, [gel]);
  const gelSide = useMemo(() => {
    const m = new MeshBasicNodeMaterial({
      transparent: true,
      depthWrite: false,
    });
    const base = color(gel);
    const facing = normalView.dot(positionViewDirection).abs().clamp(0, 1);
    const incident = positionViewDirection.negate();
    const refr = refract(incident, normalView, 1 / 1.345);
    const shift = refr.xy.sub(incident.xy).mul(vec2(1, -1)).mul(0.032);
    const backdrop = viewportSharedTexture(
      screenUV.add(shift).clamp(vec2(0.002), vec2(0.998))
    ).rgb;
    // Physical chord thickness through a gel cylinder: thickest dead-center
    // (deep rich color), thinnest near grazing left/right edges (luminous backlit rim).
    const chord = facing.pow(0.75).mul(1.85).add(0.28);
    const transmission = base.max(vec3(0.015)).log().mul(chord.mul(0.58)).exp();
    const yNorm = positionWorld.y.sub(bottomY).div(sideHeight).clamp(0, 1);
    const topGlow = smoothstep(0.15, 0.98, yNorm);
    const meniscusLine = smoothstep(0.84, 0.99, yNorm);
    const bottomRim = smoothstep(0.14, 0.0, yNorm);
    const keySide = positionWorld.x
      .mul(-0.48)
      .add(positionWorld.z.mul(-0.32))
      .div(3)
      .mul(0.5)
      .add(0.5)
      .clamp(0, 1);
    const edgeBacklight = facing.oneMinus().pow(1.8);
    const glowTint = mix(base, base.sqrt(), 0.45);
    const internalScatter = glowTint
      .mul(vec3(1.55, 1.15, 0.78))
      .mul(topGlow.mul(0.55).add(0.28))
      .mul(keySide.mul(0.55).add(0.55))
      .mul(edgeBacklight.mul(0.95).add(0.45));
    const microBubble = smoothstep(
      0.72,
      0.92,
      noise(
        vec3(
          positionWorld.x.mul(18),
          positionWorld.y.mul(42),
          positionWorld.z.mul(18)
        )
      )
    ).mul(0.16);
    const causticLine = base
      .sqrt()
      .mul(vec3(1.35, 1.15, 0.85))
      .mul(meniscusLine.mul(0.48).add(bottomRim.mul(0.32)));
    const fresnel = facing.oneMinus().pow(4.2);
    const glassSheen = vec3(0.86, 0.94, 1.0).mul(
      smoothstep(0.84, 0.9, reflectView.x.abs())
        .mul(0.38)
        .add(fresnel.mul(0.28))
    );
    m.colorNode = backdrop
      .mul(transmission)
      .mul(0.92)
      .add(internalScatter.mul(transmission.mul(0.65).add(0.35)))
      .add(causticLine)
      .add(vec3(1.0, 0.9, 0.74).mul(microBubble))
      .add(glassSheen);
    m.opacityNode = float(0.92);
    return m;
  }, [gel, bottomY, sideHeight]);
  useResource(table);
  useResource(lip);
  useResource(glass);
  useResource(vessel);
  useResource(gelSide);
  return (
    <>
      {!under && (
        <mesh rotation-x={-Math.PI / 2} position-y={-0.28} material={table}>
          <planeGeometry args={[60, 60]} />
        </mesh>
      )}
      <mesh position-y={0.201} rotation-x={-Math.PI / 2} material={lip}>
        <torusGeometry args={[3.026, 0.032, 16, 192]} />
      </mesh>
      {under ? (
        <>
          <mesh material={glass}>
            <latheGeometry args={[section, 192]} />
          </mesh>
          <mesh position-y={-1.15} material={vessel}>
            <cylinderGeometry args={[3.02, 3.02, 2.3, 128, 1, true]} />
          </mesh>
          <mesh position-y={-2.3} rotation-x={-Math.PI / 2} material={vessel}>
            <circleGeometry args={[3.02, 96]} />
          </mesh>
        </>
      ) : (
        <>
          <mesh position-y={sideCenterY} material={gelSide} renderOrder={1}>
            <cylinderGeometry args={[2.992, 2.992, sideHeight, 192, 1, true]} />
          </mesh>
          <mesh material={glass} renderOrder={2}>
            <latheGeometry args={[section, 192]} />
          </mesh>
        </>
      )}
    </>
  );
}
export default memo(DishStage);
