import { memo, useEffect, useMemo } from 'react';

import { useThree } from '@react-three/fiber';

import * as THREE from 'three/webgpu';

const OFFSET = [0.12, -0.08, 0];

function ViewerLight({ intensity, color }) {
  const camera = useThree((s) => s.camera);
  const scene = useThree((s) => s.scene);
  const light = useMemo(() => {
    const l = new THREE.SpotLight('#ffffff', 0, 9, 0.85, 0.7, 1.4);
    l.position.set(...OFFSET);
    l.target.position.set(0, 0, -1);
    l.add(l.target);
    return l;
  }, []);

  useEffect(() => {
    camera.add(light);
    if (!camera.parent) scene.add(camera);
    return () => camera.remove(light);
  }, [camera, light, scene]);

  useEffect(() => () => light.dispose(), [light]);

  useEffect(() => {
    light.color.set(color);
    Object.assign(light, { intensity });
  }, [light, color, intensity]);

  return null;
}

export default memo(ViewerLight);
