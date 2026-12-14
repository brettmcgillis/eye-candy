import React, { memo, useEffect, useRef } from 'react';

import { thumbstick } from '../../hooks/useWalker';

const REACH = 42;

function release() {
  thumbstick.x = 0;
  thumbstick.y = 0;
}

const Thumbstick = memo(function Thumbstick() {
  const knobRef = useRef(null);
  const pointerRef = useRef(null);

  useEffect(() => release, []);

  const steer = (event) => {
    if (pointerRef.current !== event.pointerId) return;
    const box = event.currentTarget.getBoundingClientRect();
    let x = (event.clientX - box.left - box.width / 2) / REACH;
    let y = (event.clientY - box.top - box.height / 2) / REACH;
    const length = Math.hypot(x, y);
    if (length > 1) {
      x /= length;
      y /= length;
    }
    thumbstick.x = x;
    thumbstick.y = y;
    knobRef.current.style.transform = `translate(${x * REACH}px, ${y * REACH}px)`;
  };
  const end = (event) => {
    if (pointerRef.current !== event.pointerId) return;
    pointerRef.current = null;
    release();
    knobRef.current.style.transform = '';
  };

  return (
    <div
      className="story-stick"
      onPointerCancel={end}
      onPointerDown={(event) => {
        pointerRef.current = event.pointerId;
        event.currentTarget.setPointerCapture(event.pointerId);
        steer(event);
      }}
      onPointerMove={steer}
      onPointerUp={end}
    >
      <div ref={knobRef} className="story-stick-knob" />
    </div>
  );
});

export default Thumbstick;
