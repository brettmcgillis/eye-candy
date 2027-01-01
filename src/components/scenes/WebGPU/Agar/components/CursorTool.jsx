import React, { memo, useEffect, useRef } from 'react';

import { useThree } from '@react-three/fiber';

import { Plane, Raycaster, Vector2, Vector3 } from 'three/webgpu';

function CursorTool({ sim, tool, brush }) {
  const cursor = useRef();
  const gl = useThree((s) => s.gl);
  const camera = useThree((s) => s.camera);
  const radius = tool === 6 ? 0.019 : brush;
  useEffect(() => {
    const canvas = gl.domElement;
    const loop = cursor.current;
    loop.visible = false;
    if (tool === 8) return undefined;
    const plane = new Plane(new Vector3(0, 1, 0), 0);
    const ray = new Raycaster();
    const point = new Vector3();
    const pointer = new Vector2();
    let active = null;
    let lastX;
    let lastY;
    function end(e) {
      if (e.pointerId !== undefined && active !== e.pointerId) return;
      lastX = undefined;
      lastY = undefined;
      active = null;
      loop.visible = false;
    }
    function leave(e) {
      loop.visible = false;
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
      const { direction } = ray.ray;
      loop.position
        .copy(point)
        .addScaledVector(direction, (sim.macro ? 0.66 : 0.23) / direction.y);
      if (active !== event.pointerId) return;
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
          radius,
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

    canvas.addEventListener('pointerdown', down);
    canvas.addEventListener('pointermove', move);
    canvas.addEventListener('lostpointercapture', end);
    canvas.addEventListener('pointerleave', leave);
    canvas.addEventListener('pointerup', end);
    canvas.addEventListener('pointercancel', end);
    window.addEventListener('blur', end);
    return () => {
      canvas.removeEventListener('pointerdown', down);
      canvas.removeEventListener('pointermove', move);
      canvas.removeEventListener('lostpointercapture', end);
      canvas.removeEventListener('pointerleave', leave);
      canvas.removeEventListener('pointerup', end);
      canvas.removeEventListener('pointercancel', end);
      window.removeEventListener('blur', end);
    };
  }, [gl, camera, sim, tool, radius]);
  return (
    <group ref={cursor}>
      <mesh rotation-x={-Math.PI / 2}>
        <torusGeometry args={[radius * 6, 0.009, 6, 48]} />
        <meshStandardMaterial
          color="#deeeee"
          metalness={0.35}
          roughness={0.24}
        />
      </mesh>
      {tool === 5 && (
        <mesh position={[radius * 6 + 0.29, 0.22, 0]} rotation-z={-0.92}>
          <cylinderGeometry args={[0.034, 0.014, 0.74, 12]} />
          <meshStandardMaterial
            color="#bac9d5"
            metalness={0.42}
            roughness={0.18}
          />
        </mesh>
      )}
    </group>
  );
}
export default memo(CursorTool);
