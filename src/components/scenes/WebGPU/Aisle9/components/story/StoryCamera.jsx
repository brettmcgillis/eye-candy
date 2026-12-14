import React, { memo, useEffect, useMemo, useRef } from 'react';

import { PerspectiveCamera } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';

import * as THREE from 'three';

import { useOperatorInput } from '@modules/cameraRig';

import useStoryStore from '../../hooks/useStoryStore';
import useWalker from '../../hooks/useWalker';
import { addShake, sampleShot } from '../../utils/story/shots';

const SITE_SECONDS = 9;
const BLEND_SECONDS = 1.4;

const StoryCamera = memo(function StoryCamera({ moment }) {
  const cameraRef = useRef(null);
  const inputRef = useOperatorInput({ enabled: true });
  const walk = useWalker({ inputRef, moment });
  const frame = useMemo(
    () => ({ position: new THREE.Vector3(), target: new THREE.Vector3() }),
    []
  );
  const blendRef = useRef(null);
  const blendFrom = useMemo(
    () => ({ position: new THREE.Vector3(), turn: new THREE.Quaternion() }),
    []
  );

  useEffect(() => {
    const camera = cameraRef.current;
    if (!camera || moment.cut || moment.beats || useStoryStore.getState().film)
      return;
    blendFrom.position.copy(camera.position);
    blendFrom.turn.copy(camera.quaternion);
    blendRef.current = useStoryStore.getState().cover
      ? null
      : performance.now();
  }, [blendFrom, moment]);

  useFrame((state, delta) => {
    const camera = cameraRef.current;
    if (!camera) return;
    const story = useStoryStore.getState();
    const { film, startedAt } = story;
    const { aspect } = camera;
    const seconds = startedAt ? (performance.now() - startedAt) / 1000 : 0;
    let fov;

    if (inputRef.current.action2) story.back();
    if (moment.explore === 'walk') {
      fov = walk(camera, Math.min(delta, 0.1), aspect);
    } else {
      if (inputRef.current.action1) story.next();
      const length = film ? moment.film : SITE_SECONDS;
      const t = Math.min(seconds / length, 1);
      fov = sampleShot(moment, t, seconds, aspect, frame);
      if (moment.shot?.shake)
        addShake(frame.target, moment.shot.shake, performance.now() / 1000);
      camera.position.copy(frame.position);
      camera.lookAt(frame.target);
    }

    if (blendRef.current !== null) {
      const t = (performance.now() - blendRef.current) / 1000 / BLEND_SECONDS;
      if (t >= 1) blendRef.current = null;
      else {
        const left = (1 - t) ** 3;
        camera.position.lerp(blendFrom.position, left);
        camera.quaternion.slerp(blendFrom.turn, left);
      }
    }

    if (camera.fov !== fov) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
  }, -0.5);

  return <PerspectiveCamera ref={cameraRef} makeDefault far={40000} near={8} />;
});

export default StoryCamera;
