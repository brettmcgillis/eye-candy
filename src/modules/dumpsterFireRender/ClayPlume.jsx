import React, { useEffect, useLayoutEffect, useMemo, useRef } from 'react';

import { useFrame, useThree } from '@react-three/fiber';

import { sd } from 'claymation/kit';
import { CatmullRomCurve3, Color, Object3D } from 'three';

import { clayBall, sculptClay, useClayAmount } from '@modules/claymation';

import streetClay from './streetClay';

export default function ClayPlume({
  points,
  fire = false,
  wisp = false,
  config,
}) {
  const mesh = useRef();
  const gpu = useThree((s) => s.gl.isWebGPURenderer);
  const smokeCount = wisp ? 17 : 30;
  const count = fire ? 18 : smokeCount;
  const shape = useMemo(
    () =>
      fire
        ? sculptClay(
            sd.drop(0, 0, 0, 0.55, 0.06, 1.65),
            [-0.8, -0.8, -0.8, 0.8, 2, 0.8],
            13,
            0.04
          )
        : clayBall(),
    [fire]
  );
  const amount = useClayAmount();
  const { material, setAmount } = useMemo(() => {
    const variant = streetClay('#ffffff', gpu, 1.6);
    const m = variant.material;
    m.vertexColors = true;
    if (fire) m.emissive.set('#922700');
    return variant;
  }, [fire, gpu]);
  useLayoutEffect(() => setAmount(amount), [amount, setAmount]);
  useEffect(() => () => material.dispose(), [material]);
  useEffect(() => () => shape.dispose(), [shape]);
  const curve = useMemo(
    () => new CatmullRomCurve3(points.map((p) => p.position)),
    [points]
  );
  const dummy = useMemo(() => new Object3D(), []);
  const last = useRef(-1);
  useLayoutEffect(() => {
    const palette = fire
      ? ['#fc4213', '#ff9316', '#ffdd43']
      : ['#372e42', '#4e4252', '#746071', '#97868a'];
    const color = new Color();
    for (let i = 0; i < count; i += 1)
      mesh.current.setColorAt(i, color.set(palette[i % palette.length]));
    mesh.current.instanceColor.needsUpdate = true;
    last.current = -1;
  }, [count, fire, curve, material]);
  useFrame(({ clock }) => {
    const frame = Math.floor(clock.elapsedTime * 12);
    if (frame === last.current) return;
    last.current = frame;
    const time = frame / 12;
    for (let i = 0; i < count; i += 1) {
      const a = i * 2.4;
      if (fire) {
        const phase = a + time * 8;
        const t = (i % 6) * 0.014;
        curve.getPoint(t, dummy.position);
        dummy.position.x += Math.sin(a) * 1.06 + 0.56;
        dummy.position.y += 0.62;
        dummy.position.z += Math.cos(a) * 0.25 - 0.54;
        dummy.rotation.set(
          0.14 * Math.sin(phase),
          a,
          -0.18 + 0.28 * Math.cos(phase)
        );
        dummy.scale.set(0.68, 0.95 + 0.35 * Math.sin(phase), 0.57);
      } else {
        const t =
          (i / count + time * (wisp ? 0.08 : 0.12) * (config.timeScale ?? 1)) %
          1;
        curve.getPoint(t * (wisp ? 0.5 : 0.64), dummy.position);
        const spread = (wisp ? 0.48 : 0.24) + t * 0.5;
        dummy.position.x += Math.cos(a) * spread;
        dummy.position.z += Math.sin(a) * spread - 0.44;
        dummy.position.y += 0.42 + Math.cos(a * 3) * 0.14;
        dummy.rotation.set(a, time * 0.5, a * 0.6);
        dummy.scale.setScalar(
          (wisp ? 0.48 : 0.81) *
            (0.84 + 0.26 * Math.sin(a * 1.43)) *
            (0.19 + 0.43 * t) *
            Math.min(1, (1 - t) * 7)
        );
      }
      dummy.updateMatrix();
      mesh.current.setMatrixAt(i, dummy.matrix);
    }
    mesh.current.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh
      userData={{ clayPlume: true }}
      args={[shape, material, count]}
      ref={mesh}
      frustumCulled={false}
      castShadow
      receiveShadow
    />
  );
}
