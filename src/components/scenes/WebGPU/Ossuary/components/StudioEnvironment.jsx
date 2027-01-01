import { memo, useEffect, useMemo } from 'react';

import { useThree } from '@react-three/fiber';

import { mix, positionLocal, uniform } from 'three/tsl';
import * as THREE from 'three/webgpu';

// Balanced clinical studio softbox dome reflected in the brushed stainless-steel
// surgical tray and bone/enamel highlights:
// - Broad diffused overhead surgical softbox bank so flat brushed steel reads
//   as authentic bright-to-mid metallic silver (not black mirror)
// - Wide side & rear-angle reflectors carving metallic roll across the lip
// - Grounded cool-slate lower hemisphere for rich metallic contrast
const SOFTBOXES = [
  {
    center: [0, 14, -4.2],
    half: [13, 0.25, 7.5],
    power: 1.12,
    tint: '#edf2f8',
  },
  {
    center: [-14, 6.5, 5.5],
    half: [0.3, 5.5, 5.5],
    power: 1.45,
    tint: '#dfeaf9',
  },
  {
    center: [14, 5.5, -4.5],
    half: [0.3, 5.0, 5.0],
    power: 1.25,
    tint: '#fff0dc',
  },
  {
    center: [0, 7.0, -15],
    half: [10.0, 3.0, 0.3],
    power: 1.35,
    tint: '#d6e1f0',
  },
  {
    center: [-7.5, 11.5, -8.5],
    half: [3.8, 0.25, 2.8],
    power: 1.95,
    tint: '#ffffff',
  },
];

function buildStudioScene(intensity) {
  const studio = new THREE.Scene();
  const dome = new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide });
  const { y } = positionLocal.normalize();
  dome.colorNode = mix(
    uniform(new THREE.Color('#232932')),
    uniform(new THREE.Color('#5a6575')),
    y.mul(0.5).add(0.5)
  );
  studio.add(new THREE.Mesh(new THREE.SphereGeometry(46, 32, 16), dome));

  SOFTBOXES.forEach(({ center, half, power, tint }) => {
    const mat = new THREE.MeshBasicNodeMaterial();
    mat.colorNode = uniform(
      new THREE.Color(tint).multiplyScalar(power * intensity)
    );
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(half[0] * 2, half[1] * 2, half[2] * 2),
      mat
    );
    mesh.position.set(...center);
    studio.add(mesh);
  });
  return studio;
}

function disposeStudio(studio) {
  studio.traverse((obj) => {
    obj.geometry?.dispose();
    obj.material?.dispose();
  });
}

function StudioEnvironment({ envIntensity = 1.0 }) {
  const { gl, scene } = useThree();
  const roundedIntensity = useMemo(
    () => Math.round(envIntensity * 20) / 20,
    [envIntensity]
  );

  useEffect(() => {
    if (!gl) return undefined;
    const generator = new THREE.PMREMGenerator(gl);
    const studio = buildStudioScene(roundedIntensity);
    const target = generator.fromScene(studio, 0, 0.1, 100);
    disposeStudio(studio);

    const prevEnv = scene.environment;
    scene.environment = target.texture;

    return () => {
      if (scene.environment === target.texture) {
        scene.environment = prevEnv;
      }
      target.dispose();
      generator.dispose();
    };
  }, [gl, roundedIntensity, scene]);

  return null;
}

export default memo(StudioEnvironment);
