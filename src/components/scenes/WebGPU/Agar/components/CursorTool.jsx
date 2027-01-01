import React, { memo, useEffect, useRef } from 'react';

import { useThree } from '@react-three/fiber';

import { Plane, Raycaster, Vector2, Vector3 } from 'three/webgpu';

const MIN_BRUSH = 0.008;
const MAX_BRUSH = 0.08;

function clampBrush(v) {
  return Math.round(Math.min(MAX_BRUSH, Math.max(MIN_BRUSH, v)) * 1000) / 1000;
}

function isTypingTarget(target) {
  if (!target) return false;
  const tag = target.tagName;
  return (
    tag === 'INPUT' ||
    tag === 'TEXTAREA' ||
    tag === 'SELECT' ||
    target.isContentEditable
  );
}

function CursorTool({ sim, tool, brush, setBrush }) {
  const cursor = useRef();
  const radiusRef = useRef(tool === 6 ? 0.019 : brush);
  const brushRef = useRef(brush);
  const setBrushRef = useRef(setBrush);
  const gl = useThree((s) => s.gl);
  const camera = useThree((s) => s.camera);
  const radius = tool === 6 ? 0.019 : brush;

  radiusRef.current = radius;
  brushRef.current = brush;
  setBrushRef.current = setBrush;

  useEffect(() => {
    const canvas = gl.domElement;
    const loop = cursor.current;
    loop.visible = false;
    if (tool === 8 || tool === 9) return undefined;
    const plane = new Plane(new Vector3(0, 1, 0), 0);
    const ray = new Raycaster();
    const point = new Vector3();
    const pointer = new Vector2();
    let active = null;
    let lastX;
    let lastY;
    function setHoverPose(pressing) {
      const hoverY = sim.macro ? 0.36 : 0.2;
      const pressY = sim.macro ? 0.22 : 0.11;
      const { direction } = ray.ray;
      loop.position
        .copy(point)
        .addScaledVector(direction, (pressing ? pressY : hoverY) / direction.y);
      loop.scale.setScalar(pressing ? 0.97 : 1);
    }
    function end(e) {
      if (e.pointerId !== undefined && active !== e.pointerId) return;
      lastX = undefined;
      lastY = undefined;
      active = null;
      if (e.type === 'blur' || e.type === 'pointerleave') {
        loop.visible = false;
        loop.scale.setScalar(1);
      } else if (loop.visible) {
        setHoverPose(false);
      }
    }
    function leave(e) {
      loop.visible = false;
      loop.scale.setScalar(1);
      if (active === e.pointerId) {
        lastX = undefined;
        lastY = undefined;
      }
    }
    function move(event) {
      if (!event.isPrimary) return;
      if (active === event.pointerId && event.buttons % 2 === 0) end(event);
      const bounds = canvas.getBoundingClientRect();
      pointer.set(
        ((event.clientX - bounds.left) / bounds.width) * 2 - 1,
        1 - ((event.clientY - bounds.top) / bounds.height) * 2
      );
      ray.setFromCamera(pointer, camera);
      loop.visible =
        !!ray.ray.intersectPlane(plane, point) &&
        point.length() < 3 - (tool === 6 ? 0.114 : 0);
      if (!loop.visible) {
        leave(event);
        return;
      }
      const pressing = active === event.pointerId;
      setHoverPose(pressing);
      if (!pressing) return;
      const { direction } = ray.ray;
      const x = point.x / 6 + 0.5;
      const y = 0.5 - point.z / 6;
      if (tool !== 6 || event.type === 'pointerdown')
        sim.paint(
          gl,
          tool,
          lastX ?? x,
          lastY ?? y,
          x,
          y,
          radiusRef.current,
          direction,
          lastX === undefined
        );
      lastX = x;
      lastY = y;
    }
    function down(e) {
      if (e.button !== 0 || !e.isPrimary) return;
      lastX = undefined;
      lastY = undefined;
      active = e.pointerId;
      canvas.setPointerCapture(active);
      move(e);
    }
    function wheel(e) {
      if (tool === 6 || !setBrushRef.current) return;
      e.preventDefault();
      const next = clampBrush(brushRef.current * Math.exp(-e.deltaY * 0.0011));
      if (next !== brushRef.current) setBrushRef.current(next);
    }
    function keydown(e) {
      if (tool === 6 || !setBrushRef.current || isTypingTarget(e.target))
        return;
      if (e.key === '[' || e.key === ']') {
        const step = e.shiftKey ? 0.008 : 0.004;
        const next = clampBrush(
          brushRef.current + (e.key === ']' ? step : -step)
        );
        if (next !== brushRef.current) setBrushRef.current(next);
      }
    }

    canvas.addEventListener('pointerdown', down);
    canvas.addEventListener('pointermove', move);
    canvas.addEventListener('lostpointercapture', end);
    canvas.addEventListener('pointerleave', leave);
    canvas.addEventListener('pointerup', end);
    canvas.addEventListener('pointercancel', end);
    canvas.addEventListener('wheel', wheel, { passive: false });
    window.addEventListener('keydown', keydown);
    window.addEventListener('blur', end);
    return () => {
      canvas.removeEventListener('pointerdown', down);
      canvas.removeEventListener('pointermove', move);
      canvas.removeEventListener('lostpointercapture', end);
      canvas.removeEventListener('pointerleave', leave);
      canvas.removeEventListener('pointerup', end);
      canvas.removeEventListener('pointercancel', end);
      canvas.removeEventListener('wheel', wheel);
      window.removeEventListener('keydown', keydown);
      window.removeEventListener('blur', end);
    };
  }, [gl, camera, sim, tool]);

  const isScrape = tool === 5;
  return (
    <group ref={cursor}>
      <mesh rotation-x={-Math.PI / 2}>
        <torusGeometry args={[radius * 6, isScrape ? 0.0075 : 0.009, 10, 56]} />
        <meshStandardMaterial
          color={isScrape ? '#f5efe6' : '#deeeee'}
          metalness={isScrape ? 0.52 : 0.42}
          roughness={isScrape ? 0.16 : 0.2}
        />
      </mesh>
    </group>
  );
}
export default memo(CursorTool);
