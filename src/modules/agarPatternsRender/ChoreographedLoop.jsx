import React, { memo, useEffect, useMemo, useRef } from 'react';

import { useFrame, useThree } from '@react-three/fiber';

import { Vector3 } from 'three/webgpu';

import {
  createStrokeTimeline,
  getLayoutChoreography,
} from '@modules/agarPatterns';

// Vertical ray yields zero parallax slope in Agar's macro surface picker,
// so choreographed UV coordinates land with exact 1:1 registration on the dish.
const STRAIGHT_DOWN = new Vector3(0, -1, 0);

// Headless-compatible driver for advancing a logo scrape or streak choreography
// on an Agar sim instance (shared by both the R3F component and video scripts).
export function createChoreographyDriver(layout, options = {}) {
  const meta = getLayoutChoreography(layout);
  if (!meta) return null;
  const timeline = createStrokeTimeline(meta.logo, {
    radiusScale: meta.radiusScale,
    ...options,
  });
  let time = 0;

  function step(gl, sim, dt) {
    if (time >= timeline.duration) {
      return timeline.sample(timeline.duration);
    }
    const prev = time;
    time = Math.min(timeline.duration, time + Math.max(0, dt));
    const segments = timeline.sampleSubsteps(prev, time);
    if (sim.paintSegments) sim.paintSegments(gl, meta.tool, segments);
    else
      for (let i = 0; i < segments.length; i += 1) {
        const seg = segments[i];
        sim.paint(
          gl,
          meta.tool,
          seg.x0,
          seg.y0,
          seg.x1,
          seg.y1,
          seg.radius,
          STRAIGHT_DOWN,
          seg.begin
        );
      }
    return timeline.sample(time);
  }

  function reset() {
    time = 0;
  }

  return {
    meta,
    timeline,
    get duration() {
      return timeline.duration;
    },
    get time() {
      return time;
    },
    step,
    reset,
  };
}

// Animated stainless-steel inoculating loop / scraper that physically draws
// Bret or Reversal in hand-drawn stroke order across the Agar dish.
function ChoreographedLoop({
  sim,
  layout,
  paused = false,
  replayKey = 0,
  playbackRate = 1,
}) {
  const groupRef = useRef(null);
  const tipRef = useRef(null);
  const gl = useThree((state) => state.gl);

  const driver = useMemo(
    () => createChoreographyDriver(layout),
    [layout, replayKey]
  );

  useEffect(() => {
    driver?.reset();
    if (groupRef.current) groupRef.current.visible = false;
  }, [driver, sim]);

  useFrame((_, delta) => {
    const group = groupRef.current;
    if (!group || !driver) return;
    if (paused) return;
    const state = driver.step(gl, sim, Math.min(delta, 0.05) * playbackRate);
    group.visible = state.active && !state.done;
    if (!group.visible) return;

    const worldX = (state.u - 0.5) * 6;
    const worldZ = (0.5 - state.v) * 6;
    const surfaceY = sim.macro ? 0.23 : 0.1;
    const liftY = state.liftHeight * 0.42;
    group.position.set(worldX, surfaceY + liftY, worldZ);

    // Subtle lift tilt between strokes without protruding handles.
    group.rotation.z = -0.03 - state.liftHeight * 0.1;
    if (tipRef.current) {
      const effectiveRadius = state.nib
        ? Math.max(state.radius, state.nib.halfWidth * 0.85)
        : state.radius;
      const s = Math.max(0.45, effectiveRadius / 0.022);
      tipRef.current.scale.setScalar(s);
    }
  }, -2);

  if (!driver) return null;
  const isScrape = driver.meta.tool === 5;

  return (
    <group ref={groupRef} visible={false}>
      <mesh ref={tipRef} rotation-x={-Math.PI / 2}>
        <torusGeometry args={[0.132, isScrape ? 0.0075 : 0.009, 10, 56]} />
        <meshStandardMaterial
          color={isScrape ? '#f5efe6' : '#deeeee'}
          metalness={isScrape ? 0.52 : 0.42}
          roughness={isScrape ? 0.16 : 0.2}
        />
      </mesh>
    </group>
  );
}

export default memo(ChoreographedLoop);
