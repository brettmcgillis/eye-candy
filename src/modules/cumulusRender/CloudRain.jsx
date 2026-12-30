import React, { useEffect, useMemo, useRef } from 'react';

import { useFrame } from '@react-three/fiber';

import { LatheGeometry, Object3D, Vector2 } from 'three';

import { createRng } from '@modules/flora';

import { momentTime, ramp } from './clayMoments';
import useClayFinish from './useClayFinish';

const DROPS = 20;
// How high the cloud hangs, directly above the open cranium it rains into. It
// only ever moves vertically, so it lifts out of the skull like a lid.
const RAIN_HEIGHT = 2;
const CRANIUM_HEIGHT = 0.72;

// A drawn raindrop, one unit wide each side: round belly, pointed top.
function teardrop() {
  const profile = Array.from({ length: 25 }, (_, i) => {
    const a = (i / 24) * Math.PI;
    return new Vector2(
      1.3 * Math.sin(a) * Math.sin(a / 2),
      a < 0.001 ? 0 : Math.cos(a)
    );
  });
  // Runs bottom to top so the faces point outward.
  const points = profile
    .reverse()
    .map(({ x, y }) => new Vector2(x, y < 0 ? y : y * 1.9));
  return new LatheGeometry(points, 20);
}

// The cloud climbs out of the skull, squashes, rains clay beads back into it
// and settles. Distances are scene units; the parent group is cloud-scaled.
export default function CloudRain({ controls: c, children }) {
  const cloud = useRef();
  const drops = useRef();
  const finish = useClayFinish(c, 'Cloud');
  const geometry = useMemo(teardrop, []);
  const material = useMemo(() => finish('#2a6db8', 0.002), [finish]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  useEffect(() => () => material.dispose(), [material]);
  const seeds = useMemo(() => {
    const rng = createRng('rain');
    return Array.from({ length: DROPS }, (_, i) => ({
      x: (rng() - 0.5) * 0.6,
      z: (rng() - 0.5) * 0.3,
      // Golden-ratio steps keep the drops from falling in clumps.
      phase: (i * 0.618) % 1,
      size: 0.048 + rng() * 0.016,
    }));
  }, []);
  const pose = useMemo(() => new Object3D(), []);

  useFrame(({ clock }) => {
    const t = momentTime(c, 'cloud rain', clock);
    const unit = 1 / c.cloudScale;
    drops.current.visible = t !== null && t > 1.4 && t < 4.7;
    if (t === null) {
      cloud.current.position.set(0, 0, 0);
      cloud.current.scale.set(1, 1, 1);
      return;
    }
    const home = c.cloudPosition;
    const up = ramp(t, 0.45, 1.3) - ramp(t, 4.6, 5.4);
    const squash = ramp(t, 1.2, 1.5) - ramp(t, 4.4, 4.7);
    const pulse =
      t > 1.5 && t < 4.4 ? Math.abs(Math.sin((t - 1.5) * 4.5)) * 0.07 : 0;
    // The parent group sits on the cloud's home and carries its scale.
    cloud.current.position.set(0, (RAIN_HEIGHT - home.y) * unit * up, 0);
    // Draws itself in before moving, so it clears the rim of the skull.
    const gather = 1 - 0.25 * (ramp(t, 0.05, 0.45) - ramp(t, 5.4, 5.8));
    cloud.current.scale
      .set(1 + 0.1 * squash, 1 - 0.14 * squash + pulse, 1 + 0.1 * squash)
      .multiplyScalar(gather);
    const top = RAIN_HEIGHT - 0.22;
    seeds.forEach(({ x, z, phase, size }, i) => {
      const fall = (t * 1.1 + phase) % 1;
      // Grows out of the belly of the cloud and vanishes inside the skull.
      const grown = Math.min(1, fall * 8, (1 - fall) * 10);
      const started = t - 1.4 > fall / 1.1 && t < 4.4 + fall / 1.1;
      pose.position.set(
        x * unit,
        (top + (CRANIUM_HEIGHT - top) * fall ** 1.25 - home.y) * unit,
        z * unit
      );
      pose.scale.setScalar(size).multiplyScalar(started ? grown * unit : 0);
      pose.updateMatrix();
      drops.current.setMatrixAt(i, pose.matrix);
    });
    Object.assign(drops.current.instanceMatrix, { needsUpdate: true });
  });

  return (
    <>
      <group ref={cloud}>{children}</group>
      <instancedMesh
        ref={drops}
        args={[geometry, material, DROPS]}
        visible={false}
        frustumCulled={false}
        castShadow
      />
    </>
  );
}
