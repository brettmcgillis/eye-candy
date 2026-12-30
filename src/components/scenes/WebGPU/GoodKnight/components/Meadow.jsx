import React, { memo, useEffect, useMemo } from 'react';

import { attribute, positionLocal, vec3 } from 'three/tsl';
import {
  BufferGeometry,
  DoubleSide,
  Float32BufferAttribute,
  MeshBasicNodeMaterial,
  MeshStandardNodeMaterial,
} from 'three/webgpu';

import { mulberry32 } from '@utils/noise2d';

import wildflowers from '../utils/flowers';
import Horizon from './Horizon';
import Sky from './Sky';

const SPECK = [
  [-1, -0.6],
  [1, -0.6],
  [0, 1.5],
];
const PETAL = [
  [-1, 0],
  [-0.25, -0.6],
  [1, 0.08],
  [-1, 0],
  [1, 0.08],
  [-0.35, 0.65],
];
function drifting(mood, phase, petals = false) {
  const random = mulberry32(175);
  const geometry = new BufferGeometry();
  const positions = [];
  const seeds = [];
  const corners = [];
  for (let i = 0; i < (petals ? 54 : 320); i += 1) {
    const x = random() * 4 - 2;
    const y = random() * 2.3;
    const z = random() * 5 - 2.5;
    const seed = random() * 6.28;
    const size = petals
      ? 0.009 + random() * 0.014
      : 0.0015 + random() ** 4 * 0.005;
    const shape = petals ? PETAL : SPECK;
    shape.forEach(([dx, dy]) => {
      positions.push(x + dx * size, y + dy * size, z + dx * size * 0.8);
      seeds.push(seed);
      corners.push(dy * size);
    });
  }
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('seed', new Float32BufferAttribute(seeds, 1));
  if (petals)
    geometry.setAttribute('corner', new Float32BufferAttribute(corners, 1));
  const material = new MeshBasicNodeMaterial({
    color: petals
      ? { sun: '#e02211', mist: '#effaff', night: '#fd6424' }[mood]
      : { sun: '#ffe897', mist: '#ebf8ff', night: '#ff6823' }[mood],
    side: DoubleSide,
    transparent: true,
    depthWrite: false,
  });
  const seed = attribute('seed', 'float');
  const spin = phase.add(seed);
  const y = phase.mul(2).add(seed.mul(13)).sin().mul(0.15);
  material.positionNode = positionLocal.add(
    vec3(spin.sin().mul(0.48), y, spin.cos().mul(0.32))
  );
  material.opacityNode = spin.mul(3).sin().mul(0.4).add(0.55);
  if (petals) {
    const age = spin.div(Math.PI * 2).fract();
    const flutter = spin.mul(7).sin().mul(0.08);
    const rise = age.mul(2.7);
    const turn = attribute('corner', 'float').mul(spin.mul(9).cos());
    material.positionNode = vec3(
      positionLocal.x.add(spin.sin().mul(0.7)),
      positionLocal.y
        .mul(0.15)
        .add(turn)
        .add(mood === 'night' ? rise : rise.oneMinus().add(1.5))
        .add(flutter),
      positionLocal.z.add(spin.cos())
    );
    material.opacityNode = age
      .mul(Math.PI)
      .sin()
      .mul(spin.mul(8).cos().mul(0.36).add(0.64));
  }
  if (!petals || mood === 'night') material.color.multiplyScalar(3);
  return { material, geometry };
}

function Meadow({ phase, mood, sky }) {
  const dust = useMemo(() => drifting(mood, phase), [mood, phase]);
  const petals = useMemo(() => drifting(mood, phase, true), [mood, phase]);
  const flowers = useMemo(() => wildflowers(mood), [mood]);
  const material = useMemo(() => {
    const m = new MeshStandardNodeMaterial({
      side: DoubleSide,
      vertexColors: true,
      roughness: 0.9,
    });
    const wave = phase
      .mul(4)
      .add(positionLocal.x.mul(4))
      .add(positionLocal.z.mul(3))
      .sin();
    const bend = wave.mul(0.12).add(0.24).mul(positionLocal.y);
    m.positionNode = positionLocal.add(vec3(bend, 0, bend.mul(0.6)));
    return m;
  }, [phase]);
  useEffect(
    () => () => {
      dust.material.dispose();
      dust.geometry.dispose();
      flowers.dispose();
      petals.material.dispose();
      petals.geometry.dispose();
    },
    [dust, flowers, petals]
  );
  useEffect(() => () => material.dispose(), [material]);
  return (
    <>
      <Sky mood={mood} sky={sky} />
      <Horizon mood={mood} />
      <mesh geometry={flowers} material={material} receiveShadow />
      <mesh {...petals} frustumCulled={false} />
      <mesh {...dust} frustumCulled={false} />
    </>
  );
}
export default memo(Meadow);
