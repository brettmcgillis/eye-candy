import React, { memo, useEffect, useMemo, useRef } from 'react';

import { useFrame } from '@react-three/fiber';

import * as THREE from 'three/webgpu';

import { TRAY_FLOOR_Y } from '../utils/trayGeometry';

const TOOL_COLORS = {
  draw: '#efe6d5',
  raise: '#f2b866',
  erase: '#e35d5b',
  slide: '#7dd3fc',
};

function CursorRing({ brushSize, cursorRef, mirror, tool }) {
  const mainRef = useRef(null);
  const mirrorRef = useRef(null);

  const geometry = useMemo(() => {
    const geo = new THREE.RingGeometry(0.92, 1.0, 48);
    geo.rotateX(-Math.PI / 2);
    return geo;
  }, []);

  const mainMaterial = useMemo(
    () =>
      new THREE.MeshBasicNodeMaterial({
        color: TOOL_COLORS.draw,
        transparent: true,
        opacity: 0.78,
        depthWrite: false,
      }),
    []
  );

  const mirrorMaterial = useMemo(
    () =>
      new THREE.MeshBasicNodeMaterial({
        color: TOOL_COLORS.draw,
        transparent: true,
        opacity: 0.34,
        depthWrite: false,
      }),
    []
  );

  useEffect(() => {
    const col = TOOL_COLORS[tool] ?? TOOL_COLORS.draw;
    mainMaterial.color.set(col);
    mirrorMaterial.color.set(col);
  }, [mainMaterial, mirrorMaterial, tool]);

  useEffect(
    () => () => {
      geometry.dispose();
      mainMaterial.dispose();
      mirrorMaterial.dispose();
    },
    [geometry, mainMaterial, mirrorMaterial]
  );

  useFrame(() => {
    const cur = cursorRef.current;
    const show = cur.visible && tool !== 'orbit';
    if (mainRef.current) {
      mainRef.current.visible = show;
      if (show) {
        mainRef.current.position.set(cur.x, TRAY_FLOOR_Y + 0.035, cur.z);
        const r = tool === 'slide' ? 0.32 : brushSize;
        mainRef.current.scale.set(r, 1, r);
      }
    }
    if (mirrorRef.current) {
      const showMirror = show && mirror && tool !== 'slide';
      mirrorRef.current.visible = showMirror;
      if (showMirror) {
        mirrorRef.current.position.set(-cur.x, TRAY_FLOOR_Y + 0.035, cur.z);
        mirrorRef.current.scale.set(brushSize, 1, brushSize);
      }
    }
  });

  return (
    <group>
      <mesh
        ref={mainRef}
        geometry={geometry}
        material={mainMaterial}
        visible={false}
      />
      <mesh
        ref={mirrorRef}
        geometry={geometry}
        material={mirrorMaterial}
        visible={false}
      />
    </group>
  );
}

export default memo(CursorRing);
