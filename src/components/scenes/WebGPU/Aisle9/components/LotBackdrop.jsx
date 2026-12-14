import React, {
  memo,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
} from 'react';

import { useGLTF } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';

import {
  float,
  length,
  materialColor,
  mix,
  positionWorld,
  uniform,
  uniformArray,
  vec3,
  vec4,
} from 'three/tsl';
import * as THREE from 'three/webgpu';

import Aisle9Store from '@elements/Aisle9Store/Aisle9Store';
import { modelFile } from '@utils/appUtils';

// Everything of the exterior model that is not its building. The interior
// store stands in the footprint, turned so its doorway opens on the lot and
// its back windows on the alley.
const OUTSIDE =
  /^(Asphalt|Background_Trees|Crosswalk|Dry_leaves|Dump_|Garbage|Grass|guard_rails|Parking_lot|Plants|Post_light|Rug003|Tiles|trash_can|Tree|Wall_)/u;
const POSITION = [13.9, -0.14, -6];
const ROTATION = [0, Math.PI / 2, 0];

// Lamp heads and the shop's own spill, in the exterior model's metres.
const LAMPS = [
  [-15.5, 6.4, 2.9],
  [5.15, 6.4, -27.3],
  [14.2, 6.4, -12.8],
  [14.2, 6.4, 4.1],
  [-5.8, 2.4, -5.5],
  [-5.8, 2.4, -28],
].map((lamp) => new THREE.Vector3(...lamp));
const LAMP_MATERIAL = 'Lights_01';

function createLight(toLot, night) {
  const lamps = uniformArray(LAMPS, 'vec3');
  const spot = toLot.mul(vec4(positionWorld, 1)).xyz;
  const glow = LAMPS.reduce((sum, _, i) => {
    const away = length(spot.sub(lamps.element(i))).div(3.6);
    return sum.add(float(1).div(away.mul(away).mul(away).add(1)));
  }, float(0));
  const lit = vec3(0.07, 0.09, 0.16).add(
    vec3(1, 0.72, 0.42).mul(glow).mul(1.1)
  );
  return mix(vec3(0.95, 0.95, 1), lit, night);
}

function createMaterial(source, light) {
  const material = new THREE.MeshBasicNodeMaterial({
    alphaTest: source.transparent || source.alphaTest > 0 ? 0.5 : 0,
    color: source.color,
    map: source.map,
    side: source.side,
  });
  material.colorNode =
    source.name === LAMP_MATERIAL
      ? vec4(1.6, 1.25, 0.8, 1)
      : vec4(materialColor.rgb.mul(light), materialColor.a);
  return material;
}

const LotBackdrop = memo(function LotBackdrop({ night = true }) {
  const groupRef = useRef(null);
  const { nodes } = useGLTF(modelFile('aisle9Store.glb'));
  const uniforms = useMemo(
    () => ({ night: uniform(1), toLot: uniform(new THREE.Matrix4()) }),
    []
  );

  useEffect(() => {
    uniforms.night.value = night ? 1 : 0;
  }, [night, uniforms]);

  // Unlit: the interior's lights are bright as day and reach everywhere.
  useLayoutEffect(() => {
    const names = new Map(
      Object.entries(nodes)
        .filter(([, node]) => node.isMesh)
        .map(([name, node]) => [node.geometry, name])
    );
    const light = createLight(uniforms.toLot, uniforms.night);
    const made = new Map();
    groupRef.current.traverse((object) => {
      const mesh = object;
      if (!mesh.isMesh) return;
      mesh.visible = OUTSIDE.test(names.get(mesh.geometry));
      if (!mesh.visible) return;
      const source = mesh.material;
      if (!made.has(source)) made.set(source, createMaterial(source, light));
      mesh.material = made.get(source);
      mesh.castShadow = false;
      mesh.receiveShadow = false;
    });
    return () => made.forEach((material) => material.dispose());
  }, [nodes, uniforms]);

  useFrame(() => {
    uniforms.toLot.value.copy(groupRef.current.matrixWorld).invert();
  });

  return (
    <group ref={groupRef} position={POSITION} rotation={ROTATION}>
      <Aisle9Store />
    </group>
  );
});

export default LotBackdrop;
