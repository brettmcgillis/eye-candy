import React, {
  memo,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
} from 'react';

import { useFrame } from '@react-three/fiber';

import { op, sd } from 'claymation/kit';
import { BackSide, Color, Euler, Object3D, Quaternion, Vector3 } from 'three';

import { sculptClay } from '@modules/claymation';
import { createRng } from '@modules/flora';

import useClayFinish, { SKY_RADIUS } from './useClayFinish';

const LOCAL_RADIUS = 2.5;
const DECOR_RADIUS = LOCAL_RADIUS * 0.94;
const FORWARD = new Vector3(0, 0, 1);

function buildStarGeometry() {
  const arms = [];
  for (let i = 0; i < 5; i += 1) {
    const a = (i / 5) * Math.PI * 2 + Math.PI / 2;
    arms.push(
      sd.capsule(
        [0, 0, 0],
        [Math.cos(a) * 0.68, Math.sin(a) * 0.68, 0],
        0.2,
        0.11
      )
    );
  }
  const shape = op.scale(
    op.blend(0.08, sd.sphere(0, 0, 0, 0.3), ...arms),
    1,
    1,
    0.95
  );
  return sculptClay(shape, [-0.82, -0.82, -0.5, 0.82, 0.82, 0.5], 22, 0.05);
}

// Sparse rolled stars pressed onto the dome.
function buildSkyStars() {
  const rng = createRng('cumulus-clay-sky-accents-v4');
  const leanRng = createRng('cumulus-clay-star-lean');
  const golden = Math.PI * (3 - Math.sqrt(5));
  const stars = [];
  const total = 240;
  for (let i = 0; i < total; i += 1) {
    const y = 1 - ((i + 0.5) / total) * 2;
    const r = Math.sqrt(Math.max(0, 1 - y * y));
    const theta = golden * i + (rng() - 0.5) * 0.32;
    const dy = (rng() - 0.5) * 0.09;
    if (rng() < 0.72) {
      stars.push({
        dir: new Vector3(
          Math.cos(theta) * r,
          y + dy,
          Math.sin(theta) * r
        ).normalize(),
        scale: 0.032 + rng() * 0.02,
        spin: rng() * Math.PI * 2,
        // Stuck on by hand, so no two sit quite flat.
        lean: [(leanRng() - 0.5) * 0.7, (leanRng() - 0.5) * 0.7],
        squash: 0.94 + rng() * 0.12,
      });
    }
  }
  return stars;
}

function populateInstances(mesh, items) {
  if (!mesh) return;
  const pose = new Object3D();
  const q = new Quaternion();
  const spinQ = new Quaternion();
  const inward = new Vector3();
  for (let i = 0; i < items.length; i += 1) {
    const { dir, scale, spin, squash, lean } = items[i];
    pose.position.copy(dir).multiplyScalar(DECOR_RADIUS);
    inward.copy(dir).negate();
    q.setFromUnitVectors(FORWARD, inward);
    spinQ.setFromAxisAngle(FORWARD, spin);
    q.multiply(spinQ);
    q.multiply(spinQ.setFromEuler(new Euler(lean[0], lean[1], 0)));
    pose.quaternion.copy(q);
    pose.scale.set(scale * squash, scale / squash, scale);
    pose.updateMatrix();
    mesh.setMatrixAt(i, pose.matrix);
  }
  const { instanceMatrix } = mesh;
  instanceMatrix.needsUpdate = true;
}

function ClaySky({ controls }) {
  const finish = useClayFinish(controls, 'Sky');
  const { backgroundColor: color, clayAmount: amount, claySkyTint } = controls;
  const dome = useRef();
  const starsRef = useRef();

  const { sky, relief } = useMemo(() => {
    const material = finish(color, 0.045, {
      side: BackSide,
      sky: true,
      tint: claySkyTint * amount,
    });
    material.depthWrite = false;
    return { sky: material, relief: material.userData.clay.uClayDetail.value };
  }, [color, amount, finish, claySkyTint]);

  const { starMat, starGeo, stars } = useMemo(() => {
    const starCol = new Color(color).lerp(new Color('#fff3c4'), 0.82);
    const material = finish(starCol, 0.006, {
      keyShade: true,
      detail: 1.8 * amount,
      prints: 0.8,
      grip: 0.5 * amount,
      tint: 0.4,
      shine: 0.6,
    });
    return {
      starMat: material,
      starGeo: buildStarGeometry(),
      stars: buildSkyStars(),
    };
  }, [color, amount, finish]);

  useLayoutEffect(() => {
    populateInstances(starsRef.current, stars);
  }, [stars, starGeo, starMat]);

  useEffect(() => () => sky.dispose(), [sky]);
  useEffect(
    () => () => {
      starMat.dispose();
      starGeo.dispose();
    },
    [starMat, starGeo]
  );

  useFrame(({ camera }) => {
    const radius = camera.far * 0.9;
    dome.current.scale.setScalar(radius / LOCAL_RADIUS);
    // Bump height is in view units while the clay pattern lives in local space.
    sky.userData.clay.uClayDetail.value = relief * (radius / SKY_RADIUS);
    camera.getWorldPosition(dome.current.position);
  });

  return (
    <group name="ClaySky" ref={dome}>
      <mesh material={sky} renderOrder={-100} frustumCulled={false}>
        <sphereGeometry args={[LOCAL_RADIUS, 64, 48]} />
      </mesh>
      <instancedMesh
        ref={starsRef}
        args={[starGeo, starMat, stars.length]}
        renderOrder={-99}
        frustumCulled={false}
      />
    </group>
  );
}

export default memo(ClaySky);
