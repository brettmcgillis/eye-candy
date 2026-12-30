import { memo, useEffect, useRef } from 'react';

import { useFrame, useThree } from '@react-three/fiber';

import * as THREE from 'three';

import { evaluateCameraSway } from '../utils/camera';

const NEXT_POS = new THREE.Vector3();

// Smooth continuous sinusoidal sway around the active OrbitControls target.
// Pauses cleanly while the user drags/zooms and adopts the released vantage.
function CameraMotion({
  azimuthDeg = 14,
  breatheDepth = 0.05,
  cameraKey = '',
  elevationDeg = 3.5,
  enabled = true,
  period = 12,
}) {
  const { camera, controls } = useThree();
  const basePosRef = useRef(null);
  const draggingRef = useRef(false);
  const phaseStartRef = useRef(null);

  useEffect(() => {
    basePosRef.current = null;
    phaseStartRef.current = null;
  }, [cameraKey]);

  useEffect(() => {
    if (!controls?.addEventListener) return undefined;

    const handleStart = () => {
      draggingRef.current = true;
    };
    const handleEnd = () => {
      draggingRef.current = false;
      basePosRef.current = camera.position.clone();
      phaseStartRef.current = null;
    };

    controls.addEventListener('start', handleStart);
    controls.addEventListener('end', handleEnd);
    return () => {
      controls.removeEventListener('start', handleStart);
      controls.removeEventListener('end', handleEnd);
    };
  }, [camera, controls]);

  useFrame((state) => {
    if (!enabled || draggingRef.current || !controls?.target) return;

    if (!basePosRef.current) {
      basePosRef.current = camera.position.clone();
      phaseStartRef.current = state.clock.elapsedTime;
    }

    if (phaseStartRef.current === null) {
      phaseStartRef.current = state.clock.elapsedTime;
    }

    const t = state.clock.elapsedTime - phaseStartRef.current;
    evaluateCameraSway(
      basePosRef.current,
      controls.target,
      t,
      { azimuthDeg, breatheDepth, elevationDeg, period },
      NEXT_POS
    );
    camera.position.copy(NEXT_POS);
    controls.update();
  });

  return null;
}

export default memo(CameraMotion);
