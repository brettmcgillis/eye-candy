/* eslint-disable no-param-reassign */
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
} from 'react';

import { useFrame, useThree } from '@react-three/fiber';

import { Vector3 } from 'three';
import { uniform } from 'three/tsl';

const UP = new Vector3(0, 1, 0);
const LOOP = 16;
export default function useStory({
  camera,
  cinematic,
  knightApiRef,
  pose,
  recording,
  replayRef,
}) {
  const phase = useMemo(() => uniform(0), []);
  const running = useRef(true);
  const opening = useRef(true);
  const surface = useThree((s) => s.gl.domElement);
  const offset = useMemo(() => new Vector3(), []);
  const restart = useCallback(() => {
    running.current = true;
    opening.current = true;
    phase.value = 0;
    knightApiRef.current?.reset();
  }, [knightApiRef, phase]);

  useLayoutEffect(() => {
    replayRef.current = restart;
    return () => {
      replayRef.current = null;
    };
  }, [replayRef, restart]);

  useLayoutEffect(() => {
    if (recording && cinematic) restart();
  }, [recording, cinematic, restart]);

  useEffect(() => {
    if (!cinematic) return undefined;
    running.current = true;
    opening.current = true;
    phase.value = 0;
    const pause = (e) => {
      if (e.target === surface) running.current = false;
    };
    const replay = (e) => {
      if (
        e.code === 'KeyR' &&
        !e.shiftKey &&
        !e.metaKey &&
        !e.ctrlKey &&
        !e.altKey &&
        !e.repeat &&
        !e.target?.isContentEditable &&
        !/INPUT|TEXTAREA|SELECT/.test(e.target?.tagName)
      )
        restart();
    };
    window.addEventListener('pointerdown', pause, true);
    surface.addEventListener('wheel', pause, true);
    window.addEventListener('keydown', replay);
    return () => {
      window.removeEventListener('pointerdown', pause, true);
      surface.removeEventListener('wheel', pause, true);
      window.removeEventListener('keydown', replay);
    };
  }, [cinematic, phase, pose, restart, surface]);
  useFrame(({ camera: cam, controls, size }, delta) => {
    if (!knightApiRef.current) return;
    if (opening.current) opening.current = false;
    else
      phase.value =
        (phase.value + (delta * Math.PI * 2) / LOOP) % (Math.PI * 2);
    const t = phase.value;
    if (
      !cinematic ||
      !running.current ||
      !controls ||
      camera.mode !== 'orbit' ||
      camera.orbit.autoRotate
    )
      return;
    const portrait = size.width < size.height;
    const frame = portrait ? camera.orbit.mobile : camera.orbit.desktop;
    const push = 0.5 - 0.5 * Math.cos(t);
    const pivot = controls.target.fromArray(frame.pivot);
    offset
      .fromArray(frame.position)
      .sub(pivot)
      .applyAxisAngle(UP, Math.sin(t) * 0.32);
    offset.y += push * (pose === 'meadow' ? 0.38 : 0.21);
    const fit = portrait ? Math.max(1, (0.56 * size.height) / size.width) : 1;
    offset.multiplyScalar(fit * (1 - push * (portrait ? 0.065 : 0.14)));
    pivot.y += push * 0.048;
    cam.position.copy(pivot).add(offset);
    cam.lookAt(pivot);
  });
  return phase;
}
