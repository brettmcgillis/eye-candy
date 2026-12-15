import React, { memo, useEffect, useMemo, useRef } from 'react';

import { useGLTF } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';

import {
  attribute,
  color,
  length,
  positionGeometry,
  positionLocal,
  sin,
  smoothstep,
  texture,
  uniform,
  uv,
  vec3,
} from 'three/tsl';
import * as THREE from 'three/webgpu';

import { modelFile } from '@utils/appUtils';

import { INDOOR_RUNS, OUTDOOR_RUNS, thin } from '../../data/ratRuns';
import { walkerSpot } from '../../hooks/useWalker';
import createVoice from '../../utils/story/ratVoice';
import createPack from '../../utils/story/scurry';
import { WORLD_SCALE, getAnchor, toWorld } from '../../utils/story/shots';
import { getLook, isCctv, isOutdoor } from '../../utils/story/steps';
import getWalkMap from '../../utils/story/walkMap';

const MODEL_SCALE = 0.01;
const BODY = 0.2;
const FUR = '#ffe9d2';
const FUR_GAIN = 1.8;
const OPEN_GLOW = 0.5;
const BURROW = [0.05, 0.5];

const countRats = (runs) => runs.reduce((sum, { pack }) => sum + pack, 0);
const CAPACITY = Math.max(countRats(OUTDOOR_RUNS), countRats(INDOOR_RUNS));
const HIDDEN = new THREE.Matrix4().makeScale(0, 0, 0);

// The model is one rigid piece with no legs: the run is all waddle and tail.
// `glow` lifts them out of the dark, which the camera grade crushes to black.
function createMaterial(source, lift) {
  const material = new THREE.MeshStandardNodeMaterial({
    color: new THREE.Color(FUR).multiplyScalar(FUR_GAIN),
    map: source.map,
    roughness: 0.9,
  });
  material.emissiveNode = texture(source.map)
    .rgb.mul(color(FUR))
    .mul(attribute('glow', 'float'))
    .mul(lift);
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

function createWorld(outdoor, anchor, day) {
  const map = getWalkMap(outdoor ? 'outdoor' : 'indoor');
  const runs = outdoor ? OUTDOOR_RUNS : INDOOR_RUNS;
  const pack = createPack(day ? thin(runs) : runs, {
    clearance: map.clearance,
  });
  const { eye, hear } = createVoice(pack, anchor, map.groundAt);
  pack.onSqueak = hear;
  return {
    eye,
    groundAt: map.groundAt,
    origin: toWorld(new THREE.Vector3(), [0, 0, 0], anchor),
    pack,
    start: null,
  };
}

// One pack lives in each place for as long as the story stays there; only a
// security cam that opens on its own spot starts the floor afresh.
const Rats = memo(function Rats({ moment }) {
  const groupRef = useRef(null);
  const meshRef = useRef(null);
  const shadowRef = useRef(null);
  const { materials, nodes } = useGLTF(modelFile('low_poly_rat.glb'));
  const { look } = moment;
  const day = getLook(moment).skyboxMode === 'day';
  const outdoor = isOutdoor(look);
  const anchor = getAnchor(look);
  const spot = moment.rats ? moment.label : null;
  const world = useMemo(
    () => createWorld(outdoor, anchor, day),
    [anchor, day, outdoor, spot]
  );
  const lift = useMemo(() => uniform(1), []);
  const source = nodes.rat1_pCylinder24_lambert1_0.geometry;
  const geometry = useMemo(() => {
    const own = source.clone();
    [
      ['gait', 4],
      ['glow', 1],
    ].forEach(([name, size]) => {
      const buffer = new THREE.InstancedBufferAttribute(
        new Float32Array(CAPACITY * size),
        size
      );
      buffer.setUsage(THREE.DynamicDrawUsage);
      own.setAttribute(name, buffer);
    });
    return own;
  }, [source]);
  const material = useMemo(
    () => createMaterial(materials.lambert1, lift),
    [lift, materials]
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

  useFrame(({ camera, clock }) => {
    const mesh = meshRef.current;
    const shadows = shadowRef.current;
    const { gait, glow } = geometry.attributes;
    const { eye, groundAt, origin, pack } = world;
    world.start ??= clock.elapsedTime;
    groupRef.current.position.copy(origin);
    lift.value = isCctv(look) ? 1 : OPEN_GLOW;
    eye.copy(camera.position);
    pack.visitor.active = moment.explore === 'walk';
    pack.visitor.x = walkerSpot.x;
    pack.visitor.z = walkerSpot.z;
    pack.advance(clock.elapsedTime - world.start);
    for (let i = 0; i < CAPACITY; i += 1) {
      const rat = pack.rats[i];
      const edge = rat?.out
        ? THREE.MathUtils.smoothstep(
            Math.min(rat.along, rat.length - rat.along),
            ...BURROW
          )
        : 0;
      if (edge < 0.02) {
        mesh.setMatrixAt(i, HIDDEN);
        shadows.setMatrixAt(i, HIDDEN);
      } else {
        const { heading, size, stride, x, z } = rat;
        const scale = size * edge;
        const effort = Math.min(rat.speed / rat.cruise, 1);
        const dx = Math.cos(heading) * BODY;
        const dz = Math.sin(heading) * BODY;
        const front = rat.floor ?? groundAt(x + dx, z + dz);
        const back = rat.floor ?? groundAt(x - dx, z - dz);
        const waddle = Math.sin(stride) * effort;
        const slope = -Math.atan2(front - back, BODY * 2);
        object.position.set(x, (front + back) / 2 + 0.015, z);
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
        glow.setX(i, rat.glow);
      }
    }
    mesh.instanceMatrix.needsUpdate = true;
    shadows.instanceMatrix.needsUpdate = true;
    gait.needsUpdate = true;
    glow.needsUpdate = true;
  });

  return (
    <group ref={groupRef} scale={WORLD_SCALE}>
      <instancedMesh
        ref={meshRef}
        args={[geometry, material, CAPACITY]}
        frustumCulled={false}
      />
      <instancedMesh
        ref={shadowRef}
        args={[shadowGeometry, shadowMaterial, CAPACITY]}
        frustumCulled={false}
      />
    </group>
  );
});

export default Rats;
