import React, { memo, useMemo } from 'react';

import {
  color,
  normalView,
  positionViewDirection,
  positionWorld,
  reflectView,
  smoothstep,
  uv,
  vec2,
  vec3,
} from 'three/tsl';
import {
  DoubleSide,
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

function DishStage({ tableColor, gel, volume }) {
  const glass = useMemo(() => {
    const m = new MeshPhysicalNodeMaterial({
      transparent: true,
      side: DoubleSide,
      roughness: 0.09,
      depthWrite: false,
      color: '#98c1c1',
      ior: 1.47,
      transmission: 0.74,
      thickness: 0.054,
    });
    const fresnel = normalView
      .dot(positionViewDirection)
      .abs()
      .oneMinus()
      .pow(3);
    const softbox = smoothstep(0.84, 0.88, reflectView.x.abs()).mul(0.74);
    m.emissiveNode = vec3(softbox.add(fresnel.mul(0.57)));
    m.opacityNode = fresnel.mul(0.54).add(0.39);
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
    m.emissiveNode = vec3(0.84, 0.96, 1).mul(
      strip.add(0.055).mul(glint.mul(1.7).add(0.14))
    );
    return m;
  }, []);
  const table = useMemo(() => {
    const m = new MeshStandardNodeMaterial();
    const d = uv().distance(vec2(0.5)).mul(60);
    const shadow = smoothstep(2.94, 3.49, d).mul(0.72).add(0.24);
    m.colorNode = color(tableColor)
      .mul(shadow)
      .mul(smoothstep(2, 7, d).mul(0.65).oneMinus());
    return m;
  }, [tableColor]);
  useResource(table);
  useResource(lip);
  useResource(glass);
  return (
    <>
      <mesh rotation-x={-Math.PI / 2} position-y={-0.28} material={table}>
        <planeGeometry args={[60, 60]} />
      </mesh>
      <mesh position-y={0.201} rotation-x={-Math.PI / 2} material={lip}>
        <torusGeometry args={[3.026, 0.032, 16, 192]} />
      </mesh>
      <mesh material={glass}>
        <latheGeometry args={[section, 192]} />
      </mesh>
      <mesh position-y={-0.134}>
        <cylinderGeometry args={[3, 3, 0.26, 192, 1, true]} />
        {volume ? (
          <meshPhysicalMaterial
            color="#fff5dc"
            transmission={0.94}
            attenuationColor={gel}
            attenuationDistance={0.48}
            ior={1.345}
            thickness={0.18}
            roughness={0.11}
          />
        ) : (
          <meshStandardMaterial color={gel} roughness={0.23} />
        )}
      </mesh>
    </>
  );
}
export default memo(DishStage);
