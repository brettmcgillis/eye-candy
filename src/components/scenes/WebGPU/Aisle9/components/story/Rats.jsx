import React, { memo, useEffect, useMemo, useRef } from 'react';

import { useGLTF } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';

import {
  attribute,
  length,
  positionGeometry,
  positionLocal,
  sin,
  smoothstep,
  uv,
  vec3,
} from 'three/tsl';
import * as THREE from 'three/webgpu';

import { modelFile } from '@utils/appUtils';

import createPack from '../../utils/story/scurry';
import { WORLD_SCALE, toWorld } from '../../utils/story/shots';
import getWalkMap from '../../utils/story/walkMap';

const ANCHOR = [-5.8, 2, -8];
const POSITION = toWorld(new THREE.Vector3(), [0, 0, 0], ANCHOR).toArray();
const MODEL_SCALE = 0.01;
const BODY = 0.2;
const FUR = '#ffe9d2';
const FUR_GAIN = 1.8;

const HIDDEN = new THREE.Matrix4().makeScale(0, 0, 0);
const groundAt = (x, z) => getWalkMap('outdoor').groundAt(x, z);

// The model is one rigid piece with no legs: the run is all waddle and tail.
function createMaterial(source) {
  const material = new THREE.MeshStandardNodeMaterial({
    color: new THREE.Color(FUR).multiplyScalar(FUR_GAIN),
    map: source.map,
    roughness: 0.9,
  });
  const gait = attribute('gait', 'vec4');
  const along = positionGeometry.x.mul(MODEL_SCALE);
  const reach = smoothstep(0.65, 2.2, along).mul(gait.w);
  const swing = sin(gait.z.mul(0.5).sub(along.mul(3.2))).mul(reach);
  material.positionNode = positionLocal.add(vec3(gait.x, 0, gait.y).mul(swing));
  return material;
}

function createShadowMaterial() {
  const material = new THREE.MeshBasicNodeMaterial({
    color: '#000000',
    depthWrite: false,
    transparent: true,
  });
  material.opacityNode = smoothstep(0.2, 0.5, length(uv().sub(0.5)))
    .oneMinus()
    .mul(0.6);
  return material;
}

const Rats = memo(function Rats({ floor = null, runs, size = 0.2 }) {
  const meshRef = useRef(null);
  const shadowRef = useRef(null);
  const startRef = useRef(null);
  const { materials, nodes } = useGLTF(modelFile('low_poly_rat.glb'));
  const pack = useMemo(() => createPack(runs, size), [runs, size]);
  const { rats } = pack;
  const source = nodes.rat1_pCylinder24_lambert1_0.geometry;
  const geometry = useMemo(() => {
    const own = source.clone();
    const gait = new THREE.InstancedBufferAttribute(
      new Float32Array(rats.length * 4),
      4
    );
    gait.setUsage(THREE.DynamicDrawUsage);
    own.setAttribute('gait', gait);
    return own;
  }, [rats, source]);
  const material = useMemo(
    () => createMaterial(materials.lambert1),
    [materials]
  );
  const shadowGeometry = useMemo(
    () => new THREE.PlaneGeometry(3, 1.9).rotateX(-Math.PI / 2),
    []
  );
  const shadowMaterial = useMemo(createShadowMaterial, []);
  const object = useMemo(() => {
    const made = new THREE.Object3D();
    made.rotation.order = 'YZX';
    return made;
  }, []);

  useEffect(() => () => geometry.dispose(), [geometry]);
  useEffect(() => () => material.dispose(), [material]);
  useEffect(
    () => () => {
      shadowGeometry.dispose();
      shadowMaterial.dispose();
    },
    [shadowGeometry, shadowMaterial]
  );

  useFrame(({ clock }) => {
    const mesh = meshRef.current;
    const shadows = shadowRef.current;
    const { gait } = geometry.attributes;
    startRef.current ??= clock.elapsedTime;
    pack.advance(clock.elapsedTime - startRef.current);
    rats.forEach((rat, i) => {
      if (!rat.out) {
        mesh.setMatrixAt(i, HIDDEN);
        shadows.setMatrixAt(i, HIDDEN);
        return;
      }
      const { heading, size: scale, stride, x, z } = rat;
      const effort = Math.min(rat.speed / rat.cruise, 1);
      const dx = Math.cos(heading) * BODY;
      const dz = Math.sin(heading) * BODY;
      const front = floor ?? groundAt(x + dx, z + dz);
      const back = floor ?? groundAt(x - dx, z - dz);
      const waddle = Math.sin(stride) * effort;
      object.position.set(x, 0, z);
      const slope = -Math.atan2(front - back, BODY * 2);
      object.position.y = (front + back) / 2 + 0.015;
      object.rotation.set(0, Math.PI - heading, slope);
      object.scale.setScalar(scale);
      object.updateMatrix();
      shadows.setMatrixAt(i, object.matrix);

      object.position.y =
        (front + back) / 2 + Math.abs(Math.cos(stride)) * effort * 0.025;
      // The model's nose points down -x.
      object.rotation.set(
        waddle * 0.12,
        Math.PI - heading + waddle * 0.14,
        slope - Math.cos(stride) * effort * 0.06
      );
      object.scale.setScalar(scale * MODEL_SCALE);
      object.updateMatrix();
      mesh.setMatrixAt(i, object.matrix);
      gait.setXYZW(
        i,
        -Math.sin(heading),
        Math.cos(heading),
        stride,
        scale * (0.1 + effort * 0.35)
      );
    });
    mesh.instanceMatrix.needsUpdate = true;
    shadows.instanceMatrix.needsUpdate = true;
    gait.needsUpdate = true;
  });

  return (
    <group position={POSITION} scale={WORLD_SCALE}>
      <instancedMesh
        ref={meshRef}
        args={[geometry, material, rats.length]}
        frustumCulled={false}
      />
      <instancedMesh
        ref={shadowRef}
        args={[shadowGeometry, shadowMaterial, rats.length]}
        frustumCulled={false}
      />
    </group>
  );
});

export default Rats;
